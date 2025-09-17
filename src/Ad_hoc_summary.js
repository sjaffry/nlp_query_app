import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Amplify } from 'aws-amplify';
import { withAuthenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import awsExports from './aws-exports';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { List, ListItem, ListItemIcon, Box, Paper, TextField, Typography, Button, CircularProgress, useMediaQuery, useTheme, IconButton } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import { Link } from "react-router-dom";
import Dashboard from './components/Dashboard';
import Sidepanel from './components/Sidepanel';
Amplify.configure(awsExports);


const theme = createTheme({
  palette: {
    primary: {
      main: '#667eea',
      light: '#4facfe',
      dark: '#764ba2',
    },
    secondary: {
      main: '#f093fb',
      light: '#f5f7fa',
      dark: '#c471f5',
    },
    background: {
      default: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      paper: 'rgba(255, 255, 255, 0.9)',
    },
    text: {
      primary: '#2d3748',
      secondary: '#4a5568',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h4: {
      fontWeight: 700,
      fontSize: '2.125rem',
      lineHeight: 1.235,
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.5rem',
      lineHeight: 1.334,
    },
    h6: {
      fontWeight: 600,
      fontSize: '1.25rem',
      lineHeight: 1.6,
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: '12px',
          padding: '12px 24px',
          fontSize: '1rem',
          fontWeight: 600,
          transition: 'all 0.3s ease',
          '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: '0 8px 25px rgba(0, 0, 0, 0.15)',
          },
        },
        contained: {
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
          '&:hover': {
            background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
            boxShadow: '0 8px 25px rgba(102, 126, 234, 0.5)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: '20px',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '12px',
            '& fieldset': {
              borderColor: 'rgba(102, 126, 234, 0.3)',
            },
            '&:hover fieldset': {
              borderColor: '#667eea',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#667eea',
            },
          },
          '& .MuiInputLabel-root.Mui-focused': {
            color: '#667eea',
          },
        },
      },
    },
  },
});

const Ad_hoc_summary = ({ signOut, user }) => {
  const [submitLoading, setSubmitLoading] = useState(false);
  const [reviewDate, setReviewDate] = useState('');
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState(null);
  const [summary, setSummary] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [showSpinner, setShowSpinner] = useState(false);
  const [showFilename, setShowFilename] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const business_name = user.signInUserSession.idToken.payload['cognito:groups']?.filter(group => group !== 'tennis-admin');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm')); 

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };  
  
  useEffect(() => {}, []);

  const splitLLMResult = (text) => {
    const summaryMatch = text.match(/Summary:(.*?)(?=Top 5 recommendations:|$)/s);
    const recommendationsMatch = text.match(/Top 5 recommendations:(.*)/s);  

    // Extract the Summary and Recommendations sections
    const summary = summaryMatch ? summaryMatch[1].trim() : "";
    const recommendations = recommendationsMatch ? recommendationsMatch[1].trim() : "";

    return {
      "Summary": summary,
      "Recommendations": recommendations
    };

  }  
// Call LLM Summary API
  const GenerateSummary = async (fileName) => {
    setSummaryLoading(true);
    setSummary(null);
    setRecommendations(null);

    // Call LLM Summary API
    const url1 = 'https://gcgvfmgyl7.execute-api.us-west-2.amazonaws.com/Prod';

    axios.get(url1, {
      params: {
        file_name: fileName
      },
      headers: {
        Authorization: user.signInUserSession.idToken.jwtToken
      }
    })
    .then(response => {
      const llmText = splitLLMResult(response.data);
      setSummary(llmText.Summary);
      setRecommendations(llmText.Recommendations);
      setErrorMsg(null);
      setSummaryLoading(false);
    })
    .catch(error => {
      console.error('Error:', error);
      setErrorMsg(error.message);
      setSummary(null);
    });
  }

// S3 Upload
const handleFileUpload = async (event) => {
  const file = event.target.files[0];
  setFile(file);
  const fileType = file.type;
  const fileName = file.name;
  //PROD URL
  const url = "https://gq1wvizjv4.execute-api.us-west-2.amazonaws.com/Prod?"
  const signUrl = url.concat("business_name="+business_name+"&file_name="+fileName+"&upload_dir=document");
  const presign_api_options = {
    headers: {
      Authorization: user.signInUserSession.idToken.jwtToken
    }
  }
  axios.get(signUrl, presign_api_options)
  .then(response => {
    var signedRequest = response.data.uploadURL;
    var options = {
      headers: {
        'Content-Type': fileType,
      }
    };
    setShowSpinner(true);
    axios.put(signedRequest,file,options)
    .then(
      result => { 
        setShowSpinner(false);
        setShowFilename(true);
        GenerateSummary(file.name)
      })
    .catch(error => {
      alert("ERROR " + JSON.stringify(error));
    })
  })
  .catch(error => {
    alert(JSON.stringify(error));
  })
};  

// Call LLM Q&A API
  const handleSubmit = async (event) => {
    event.preventDefault();

    // Form validation
    if (!query.trim() || !reviewDate) {
        alert('Select a week and enter a question before submitting.');
        return;
      }
      setSubmitLoading(true);
      setResponse(null);
  
      try {
        const response = await axios.get('https://yyea5arxea.execute-api.us-west-2.amazonaws.com/prod', {
            params: {
              date_range: reviewDate,
              query: query
            },
            headers: {
              Authorization: user.signInUserSession.idToken.jwtToken
            },
          });
          setResponse(response.data);
          setErrorMsg(null);
      } catch (error) {
        console.error('Error:', error);
        setErrorMsg(error.message);
        setResponse(null);
      }

      setSubmitLoading(false);
  };

  return (
    <ThemeProvider theme={theme}>
      <Box 
        sx={{ 
          display: 'flex', 
          minHeight: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)',
        }}
      >
        {!isMobile && (
          <Button 
            variant="contained" 
            sx={{ 
              position: 'absolute', 
              top: 16, 
              right: 16, 
              background: 'linear-gradient(135deg, #2c3e50 0%, #3498db 100%)',
              borderRadius: '12px',
              zIndex: 1000,
              '&:hover': {
                background: 'linear-gradient(135deg, #34495e 0%, #2980b9 100%)',
                transform: 'translateY(-2px)',
              }
            }} 
            onClick={signOut}
          >
            Logout
          </Button>
        )}
        {isMobile && (
          <IconButton 
            sx={{ 
              position: 'absolute',
              top: 16,
              left: 4,
              zIndex: 1000,
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(102, 126, 234, 0.2)',
              borderRadius: '12px',
              width: 48,
              height: 48,
              boxShadow: '0 8px 16px -4px rgba(0, 0, 0, 0.1)',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0.9) 100%)',
                transform: 'translateY(-2px)',
                boxShadow: '0 12px 20px -4px rgba(0, 0, 0, 0.15)',
              }
            }} 
            onClick={toggleSidebar}
          >
            <MenuIcon sx={{ 
              color: '#667eea',
              fontSize: '1.5rem',
            }} />
          </IconButton>
        )}
        <Sidepanel isOpen={isSidebarOpen} toggleSidebar={toggleSidebar} business_name={business_name} />
        <Box 
          sx={{ 
            flexGrow: 1,
            p: 4,
            pt: isMobile ? 8 : 4,
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: isMobile ? 'flex-end' : 'center',
            gap: 4,
            pr: isMobile ? 6 : 4,
          }}
        >
          <Box
            sx={{
              width: '100%',
              maxWidth: '1000px',
              p: 4,
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              borderRadius: '20px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            }}
          >
            <Typography 
              variant="h4" 
              gutterBottom 
              sx={{ 
                mb: 4,
                fontWeight: 700,
                textAlign: 'center',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                color: 'transparent',
              }}
            >
              Welcome {user.signInUserSession.idToken.payload.given_name}
            </Typography>
            
            {errorMsg && (
              <Box
                sx={{
                  p: 2,
                  mb: 3,
                  background: 'linear-gradient(135deg, rgba(255, 107, 107, 0.1) 0%, rgba(238, 90, 36, 0.1) 100%)',
                  border: '1px solid rgba(255, 107, 107, 0.3)',
                  borderRadius: '12px',
                  color: '#e53e3e',
                  textAlign: 'center',
                }}
              >
                {errorMsg}
              </Box>
            )}
            
            <Typography 
              variant="h5" 
              gutterBottom
              sx={{ 
                mb: 3,
                fontWeight: 600,
                color: '#2d3748',
                textAlign: 'center',
              }}
            >
              Analyze Reviews Ad-hoc
            </Typography>
            
            <Box sx={{ display: 'flex', mb: 4, justifyContent: 'center', alignItems: 'center', gap: 2 }}>
              <Button
                variant="contained"
                component="label"
                sx={{ 
                  minWidth: '200px',
                  py: 2,
                  background: '#3f5caaff',
                  '&:hover': {
                    background: '#1e40af',
                  }
                }}
              >
                Upload File
                <input
                  type="file"
                  hidden
                  onChange={handleFileUpload}
                />
              </Button>
              {showSpinner && (
                <CircularProgress 
                  sx={{
                    color: '#667eea',
                    '& .MuiCircularProgress-circle': {
                      strokeLinecap: 'round',
                    },
                  }}
                  size={32}
                  thickness={4}
                />
              )}
              {showFilename && (
                <Box
                  sx={{
                    px: 3,
                    py: 1,
                    background: 'linear-gradient(135deg, rgba(79, 172, 254, 0.1) 0%, rgba(0, 242, 254, 0.1) 100%)',
                    border: '1px solid rgba(79, 172, 254, 0.3)',
                    borderRadius: '12px',
                    color: '#4facfe',
                    fontWeight: 600,
                  }}
                >
                  {file.name}
                </Box>
              )}
            </Box>
            
            <Dashboard
              summaryLoading={summaryLoading}
              summary={summary}
              recommendations={recommendations}
              reviewDate={reviewDate}
              jwtToken=''
              eventName=''
            />
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

export default withAuthenticator(Ad_hoc_summary);

