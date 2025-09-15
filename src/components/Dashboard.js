import React, { useState } from 'react';
import { Box, Button, Typography, Paper, TextField, CircularProgress, Grid, useMediaQuery, useTheme } from '@mui/material';
import { useNavigate } from "react-router-dom";

const Dashboard = ({
  summaryLoading,
  summary,
  recommendations,
  reviewDate,
  jwtToken,
  eventName,
  reviewCount
}) => {

  const [isDownloading, setIsDownloading] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const conversational_qnaPage = `/Conversational_qna`;
  const navigate = useNavigate();

  const handleDownloadClick = async (jwtToken, reviewDate, eventName) => {
    
    setIsDownloading(true);
    var file_prefix = 'transcribe-output/FTSC/';
    var reviewsFileName = 'original-reviews-';

    if (eventName === '') {
       file_prefix += reviewDate+'/combinedreviews.txt';
       reviewsFileName += reviewDate+'.csv'
     } else {
       file_prefix += 'events/'+eventName+'/'+reviewDate+'/combinedreviews.txt';
       reviewsFileName += eventName+'-'+reviewDate+'.csv'
     }

    fetch('https://vead3g93ib.execute-api.us-west-2.amazonaws.com/Prod/?file_prefix='+file_prefix, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': jwtToken
        },
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error('Network response was not ok');
          }
          return response.blob();
        })
        .then((blob) => {
          // Create a temporary URL for the blob
          const url = window.URL.createObjectURL(blob);
  
          // Create a hidden anchor element to trigger the download
          const a = document.createElement('a');
          a.style.display = 'none';
          a.href = url;
          a.download = reviewsFileName;
          document.body.appendChild(a);
  
          // Trigger the click event on the anchor element to start the download
          a.click();
  
          // Clean up the temporary URL and anchor element
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
          setIsDownloading(false);
        })
        .catch((error) => {
          console.error('Error downloading file:', error);
        });
  };
  
  const handleDigDeeperClick = () => {
    navigate(conversational_qnaPage);
  };

  return (
    <Box>
      <Grid container spacing={isMobile ? 2 : 4} mb={6}>
        <Grid item xs={12} md={6}>
          <Paper 
            elevation={0}
            sx={{ 
              p: 4, 
              borderRadius: '20px',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              transition: 'all 0.3s ease',
              height: '500px',
              display: 'flex',
              flexDirection: 'column',
              '&:hover': {
                transform: 'translateY(-4px)',
                boxShadow: '0 25px 30px -5px rgba(0, 0, 0, 0.15), 0 15px 15px -5px rgba(0, 0, 0, 0.06)',
              }
            }}
          >
            <Typography 
              variant="h5" 
              gutterBottom 
              sx={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                fontWeight: 700,
                mb: 3,
              }}
            >
              Summary of {reviewCount} comments
            </Typography>
            {summaryLoading && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress 
                  sx={{
                    color: '#667eea',
                    '& .MuiCircularProgress-circle': {
                      strokeLinecap: 'round',
                    },
                  }}
                  size={40}
                  thickness={4}
                />
              </Box>
            )}
            <TextField 
              multiline
              variant="outlined" 
              InputProps={{
                readOnly: true,
                sx: {
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  borderRadius: '16px',
                  '& .MuiOutlinedInput-notchedOutline': {
                    border: 'none',
                  },
                  fontSize: '1rem',
                  lineHeight: 1.6,
                  height: '100%',
                }
              }}
              maxRows={12}
              fullWidth 
              value={summary || ''}
              placeholder="Analysis summary will appear here..."
              sx={{
                flex: 1,
                '& .MuiInputBase-input': {
                  color: '#2d3748',
                  fontFamily: '"Inter", sans-serif',
                }
              }}
            />
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper 
            elevation={0}
            sx={{ 
              p: 4, 
              borderRadius: '20px',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              transition: 'all 0.3s ease',
              height: '500px',
              display: 'flex',
              flexDirection: 'column',
              '&:hover': {
                transform: 'translateY(-4px)',
                boxShadow: '0 25px 30px -5px rgba(0, 0, 0, 0.15), 0 15px 15px -5px rgba(0, 0, 0, 0.06)',
              }
            }}
          >
            <Typography 
              variant="h5" 
              gutterBottom
              sx={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                fontWeight: 700,
                mb: 3,
              }}
            >
              Top 5 recommendations
            </Typography>
            {summaryLoading && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress 
                  sx={{
                    color: '#667eea',
                    '& .MuiCircularProgress-circle': {
                      strokeLinecap: 'round',
                    },
                  }}
                  size={40}
                  thickness={4}
                />
              </Box>
            )}
            <TextField 
              multiline
              variant="outlined" 
              InputProps={{
                readOnly: true,
                sx: {
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  borderRadius: '16px',
                  '& .MuiOutlinedInput-notchedOutline': {
                    border: 'none',
                  },
                  fontSize: '1rem',
                  lineHeight: 1.8,
                  height: '100%',
                }
              }}
              maxRows={12}
              fullWidth 
              value={recommendations || ''}
              placeholder="Recommendations will appear here..."
              sx={{
                flex: 1,
                '& .MuiInputBase-input': {
                  color: '#2d3748',
                  fontFamily: '"Inter", sans-serif',
                }
              }}
            />
          </Paper>
        </Grid>
      </Grid>
      <Box sx={{ 
        display: 'flex', 
        mb: 6, 
        justifyContent: 'center',
        gap: 3,
        flexDirection: isMobile ? 'column' : 'row',
      }}>
        <Button 
          variant="contained" 
          disabled={!summary || !jwtToken || isDownloading}
          onClick={() => handleDownloadClick(jwtToken, reviewDate, eventName)}
          sx={{
            width: isMobile ? '100%' : 'auto', 
            minWidth: '200px',
            p: 3,
            borderRadius: '16px',
            background: summary 
              ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
              : 'rgba(255, 255, 255, 0.7)',
            color: summary ? 'white' : '#718096',
            fontSize: '1rem',
            fontWeight: 600,
            boxShadow: summary 
              ? '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
              : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            transition: 'all 0.3s ease',
            '&:hover': {
              transform: summary ? 'translateY(-2px)' : 'none',
              background: summary 
                ? 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)'
                : 'rgba(255, 255, 255, 0.7)',
              boxShadow: summary 
                ? '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
                : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            },
            '&:disabled': {
              background: 'rgba(255, 255, 255, 0.7)',
              color: '#a0aec0',
            }
          }}
        >
          Download original responses
        </Button>
        {isDownloading && (
          <CircularProgress 
            sx={{
              color: '#4facfe',
              alignSelf: 'center',
            }}
            size={24}
          />
        )}
        <Button 
          variant="contained" 
          disabled={!summary || !jwtToken || isDownloading}
          onClick={handleDigDeeperClick}
          sx={{
            width: isMobile ? '100%' : 'auto', 
            minWidth: '200px',
            p: 3,
            borderRadius: '16px',
            background: summary 
              ? 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' 
              : 'rgba(255, 255, 255, 0.7)',
            color: summary ? 'white' : '#718096',
            fontSize: '1rem',
            fontWeight: 600,
            boxShadow: summary 
              ? '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
              : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            transition: 'all 0.3s ease',
            '&:hover': {
              transform: summary ? 'translateY(-2px)' : 'none',
              background: summary 
                ? 'linear-gradient(135deg, #e056fd 0%, #f64f59 100%)'
                : 'rgba(255, 255, 255, 0.7)',
              boxShadow: summary 
                ? '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
                : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            },
            '&:disabled': {
              background: 'rgba(255, 255, 255, 0.7)',
              color: '#a0aec0',
            }
          }}
        >
          Dig Deeper
        </Button>
      </Box>
    </Box>
  );
};

export default Dashboard;