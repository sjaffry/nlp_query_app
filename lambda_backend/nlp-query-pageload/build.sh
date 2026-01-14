#!/bin/bash
docker buildx build --platform linux/amd64 -t nlp-query-app .
docker tag nlp-query-app:latest 303830944942.dkr.ecr.us-west-2.amazonaws.com/nlp-query-app:qpl
docker push 303830944942.dkr.ecr.us-west-2.amazonaws.com/nlp-query-app:qpl