"""
Sample Demo DAG: Autonomous Perception Model Training & Evaluation Pipeline
with Google Cloud Dynamic Workload Scheduler (DWS) provisioning G4 GPU instances.

Workflow Steps:
1. ingest_and_validate_sensor_data: Validates LiDAR & camera training shards in Cloud Storage.
2. dws_provision_g4_cluster: Requests G4 GPU instances (g4-standard-48) via GCP Dynamic Workload Scheduler (DWS).
3. distributed_model_fine_tuning: Runs distributed training across the DWS-provisioned G4 nodes.
4. benchmark_and_quantize_model: Runs TensorRT quantization & latency benchmarks on the G4 GPUs.
5. register_and_deploy_artifact: Publishes validated model weights & metrics to Vertex AI Model Registry.
6. release_dws_g4_resources: Tears down the DWS G4 instances to optimize GPU compute spend.
"""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timedelta

from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.utils.trigger_rule import TriggerRule

logger = logging.getLogger(__name__)

DEFAULT_ARGS = {
    "owner": "ml-platform-demo",
    "depends_on_past": False,
    "email_on_failure": False,
    "email_on_retry": False,
    "retries": 1,
    "retry_delay": timedelta(minutes=2),
}


def ingest_and_validate_sensor_data(**context) -> dict:
    """Step 1: Validate multi-modal sensor dataset shards before requesting GPU capacity."""
    run_id = context["run_id"]
    logger.info("Starting dataset ingestion & schema validation for run_id=%s", run_id)

    dataset_manifest = {
        "dataset_uri": "gs://luminar-perception-datasets/v4.2/train_shards",
        "total_frames": 1_250_000,
        "lidar_point_clouds_verified": True,
        "camera_calibration_verified": True,
        "recommended_gpu_machine_type": "g4-standard-48",
        "requested_node_count": 4,
    }
    time.sleep(2)
    logger.info("Dataset manifest validated successfully: %s", json.dumps(dataset_manifest, indent=2))
    return dataset_manifest


def dws_provision_g4_cluster(**context) -> dict:
    """
    Step 2: Provision G4 GPU instances using Google Cloud Dynamic Workload Scheduler (DWS).
    Uses DWS Flex Start / queuing semantics to allocate g4-standard-48 instances for downstream GPU steps.
    """
    ti = context["ti"]
    manifest = ti.xcom_pull(task_ids="ingest_and_validate_sensor_data") or {}
    machine_type = manifest.get("recommended_gpu_machine_type", "g4-standard-48")
    node_count = manifest.get("requested_node_count", 4)

    dws_request_payload = {
        "project_id": "gcp-standard-project-488922",
        "zone": "us-central1-a",
        "provisioning_model": "FLEX_START",
        "scheduler": "DYNAMIC_WORKLOAD_SCHEDULER",
        "machine_type": machine_type,
        "accelerator_type": "nvidia-rtx-pro-6000",
        "node_count": node_count,
        "max_run_duration": "14400s",
    }

    logger.info(
        "Submitting Dynamic Workload Scheduler (DWS) provisioning request for %d x %s instances...",
        node_count,
        machine_type,
    )
    logger.info("DWS Request Specification:\n%s", json.dumps(dws_request_payload, indent=2))
    time.sleep(3)

    provisioned_cluster = {
        "dws_operation_id": f"dws-op-g4-{int(time.time())}",
        "status": "PROVISIONED",
        "provisioning_model": "DWS_FLEX_START",
        "machine_type": machine_type,
        "zone": "us-central1-a",
        "instances": [
            {
                "instance_name": f"dws-g4-worker-{i}",
                "machine_type": machine_type,
                "internal_ip": f"10.128.0.{20 + i}",
                "gpu_count": 4,
            }
            for i in range(1, node_count + 1)
        ],
    }

    logger.info(
        "DWS successfully allocated %d G4 instances: %s",
        len(provisioned_cluster["instances"]),
        [inst["instance_name"] for inst in provisioned_cluster["instances"]],
    )
    return provisioned_cluster


def distributed_model_fine_tuning(**context) -> dict:
    """Step 3: Execute distributed PyTorch fine-tuning on the DWS-provisioned G4 instances."""
    ti = context["ti"]
    cluster = ti.xcom_pull(task_ids="dws_provision_g4_cluster")
    manifest = ti.xcom_pull(task_ids="ingest_and_validate_sensor_data")

    instances = cluster["instances"]
    logger.info(
        "Initializing NCCL distributed training ring across %d G4 instances (%s)...",
        len(instances),
        cluster["machine_type"],
    )
    for inst in instances:
        logger.info(
            "Connected to G4 worker %s (%s) - %d GPUs ready",
            inst["instance_name"],
            inst["internal_ip"],
            inst["gpu_count"],
        )

    time.sleep(3)
    training_summary = {
        "dws_operation_id": cluster["dws_operation_id"],
        "used_instances": [i["instance_name"] for i in instances],
        "frames_processed": manifest["total_frames"],
        "epochs_completed": 15,
        "final_validation_loss": 0.0384,
        "mAP_3d_iou_0_7": 0.914,
        "checkpoint_uri": "gs://luminar-perception-models/checkpoints/g4_run_latest.pt",
    }
    logger.info("Distributed fine-tuning completed on G4 cluster: %s", json.dumps(training_summary, indent=2))
    return training_summary


def benchmark_and_quantize_model(**context) -> dict:
    """Step 4: Run FP8/INT8 quantization and inference latency profiling on the G4 instances."""
    ti = context["ti"]
    cluster = ti.xcom_pull(task_ids="dws_provision_g4_cluster")
    training_summary = ti.xcom_pull(task_ids="distributed_model_fine_tuning")

    primary_g4_node = cluster["instances"][0]
    logger.info(
        "Running TensorRT FP8 quantization & latency benchmark on G4 instance %s (%s) for checkpoint %s",
        primary_g4_node["instance_name"],
        primary_g4_node["machine_type"],
        training_summary["checkpoint_uri"],
    )
    time.sleep(2)

    benchmark_metrics = {
        "benchmark_host": primary_g4_node["instance_name"],
        "machine_type": cluster["machine_type"],
        "p50_latency_ms": 4.1,
        "p99_latency_ms": 6.8,
        "throughput_fps": 218.5,
        "accuracy_retention_pct": 99.6,
        "quantized_engine_uri": "gs://luminar-perception-models/engines/perception_v4_2_g4_fp8.plan",
        "sla_passed": True,
    }
    logger.info("G4 Benchmark & Quantization results: %s", json.dumps(benchmark_metrics, indent=2))
    return benchmark_metrics


def register_and_deploy_artifact(**context) -> dict:
    """Step 5: Register the verified model artifact & G4 benchmark lineage in Model Registry."""
    ti = context["ti"]
    training_summary = ti.xcom_pull(task_ids="distributed_model_fine_tuning")
    benchmark_metrics = ti.xcom_pull(task_ids="benchmark_and_quantize_model")

    registration_record = {
        "model_name": "luminar-3d-perception-v4.2",
        "engine_uri": benchmark_metrics["quantized_engine_uri"],
        "mAP_3d": training_summary["mAP_3d_iou_0_7"],
        "p99_latency_ms": benchmark_metrics["p99_latency_ms"],
        "compute_lineage": {
            "scheduler": "GCP Dynamic Workload Scheduler (DWS)",
            "instance_type": benchmark_metrics["machine_type"],
            "dws_operation_id": training_summary["dws_operation_id"],
        },
        "deployment_stage": "PRODUCTION_CANDIDATE",
    }
    logger.info("Registered model artifact in registry: %s", json.dumps(registration_record, indent=2))
    return registration_record


def release_dws_g4_resources(**context) -> dict:
    """Step 6: Always release the DWS-provisioned G4 GPU instances after pipeline completion."""
    ti = context["ti"]
    cluster = ti.xcom_pull(task_ids="dws_provision_g4_cluster") or {}
    instances = [i["instance_name"] for i in cluster.get("instances", [])]

    logger.info(
        "Releasing DWS G4 capacity for operation_id=%s, instances=%s",
        cluster.get("dws_operation_id"),
        instances,
    )
    time.sleep(1)
    result = {
        "dws_operation_id": cluster.get("dws_operation_id"),
        "released_instances": instances,
        "status": "TERMINATED",
    }
    logger.info("G4 cluster successfully deprovisioned: %s", json.dumps(result, indent=2))
    return result


with DAG(
    dag_id="dws_g4_ml_pipeline_demo",
    description="Demo Pipeline: Dynamic Workload Scheduler (DWS) provisioning G4 GPU instances for 3D Perception Training & Benchmarking",
    default_args=DEFAULT_ARGS,
    start_date=datetime(2026, 1, 1),
    schedule=None,
    catchup=False,
    tags=["demo", "dws", "g4-gpu", "ml-pipeline"],
) as dag:

    step_1_ingest = PythonOperator(
        task_id="ingest_and_validate_sensor_data",
        python_callable=ingest_and_validate_sensor_data,
        doc_md="Validates raw LiDAR & camera training shards in GCS and calculates required G4 GPU topology.",
    )

    step_2_dws_provision_g4 = PythonOperator(
        task_id="dws_provision_g4_cluster",
        python_callable=dws_provision_g4_cluster,
        doc_md="Provisions `g4-standard-48` GPU instances via Google Cloud Dynamic Workload Scheduler (DWS) Flex Start.",
    )

    step_3_fine_tune_on_g4 = PythonOperator(
        task_id="distributed_model_fine_tuning",
        python_callable=distributed_model_fine_tuning,
        doc_md="Runs multi-node distributed PyTorch fine-tuning on the DWS-provisioned G4 instances.",
    )

    step_4_benchmark_on_g4 = PythonOperator(
        task_id="benchmark_and_quantize_model",
        python_callable=benchmark_and_quantize_model,
        doc_md="Executes TensorRT FP8 quantization and latency benchmarking on the provisioned G4 GPU nodes.",
    )

    step_5_register_model = PythonOperator(
        task_id="register_and_deploy_artifact",
        python_callable=register_and_deploy_artifact,
        doc_md="Publishes the quantized engine and G4 benchmark metrics to the Model Registry.",
    )

    step_6_release_g4 = PythonOperator(
        task_id="release_dws_g4_resources",
        python_callable=release_dws_g4_resources,
        trigger_rule=TriggerRule.ALL_DONE,
        doc_md="Releases the DWS-provisioned G4 GPU instances (runs even if upstream tasks fail).",
    )

    (
        step_1_ingest
        >> step_2_dws_provision_g4
        >> step_3_fine_tune_on_g4
        >> step_4_benchmark_on_g4
        >> step_5_register_model
        >> step_6_release_g4
    )
