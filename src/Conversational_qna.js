import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Amplify } from 'aws-amplify';
import { withAuthenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import awsExports from './aws-exports';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { List, ListItem, ListItemIcon, Box, Paper, TextField, Typography, Button, CircularProgress, useMediaQuery, useTheme, IconButton } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import Sidepanel from './components/Sidepanel';
Amplify.configure(awsExports);


const theme = createTheme({
  palette: {
    primary: {
      main: '#667eea',
      light: '#9bb5ff',
      dark: '#3b49b7',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#f093fb',
      light: '#ff90ff',
      dark: '#bc62c8',
      contrastText: '#ffffff',
    },
    accent: {
      main: '#4facfe',
      light: '#8ae4ff',
      dark: '#1976cb',
    },
    background: {
      default: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      paper: '#ffffff',
    },
    text: {
      primary: '#2d3748',
      secondary: '#4a5568',
    },
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", sans-serif',
    h4: {
      fontWeight: 700,
      letterSpacing: '-0.025em',
      color: '#2d3748',
    },
    h5: {
      fontWeight: 600,
      letterSpacing: '-0.01em',
      color: '#2d3748',
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: '12px',
          textTransform: 'none',
          fontWeight: 600,
          padding: '12px 24px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
          transition: 'all 0.3s ease',
          '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          },
        },
        contained: {
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          '&:hover': {
            background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: '16px',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          backdropFilter: 'blur(10px)',
        },
      },
    },
  },
});

const Conversational_qna = ({ signOut, user }) => {
  const [submitLoading, setSubmitLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [response, setResponse] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sources, setSources] = useState(null);
  const business_name = user.signInUserSession.idToken.payload['cognito:groups']?.filter(group => group !== 'tennis-admin');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm')); 

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };  
  
  useEffect(() => {}, []);

// Call LLM Q&A API
  const handleSubmit = async (event) => {
      event.preventDefault();
      setSubmitLoading(true);
      setResponse(null);
      setSources(null);
      setSubmittedQuery(query);

      try {
        const response = await axios.get('https://yyea5arxea.execute-api.us-west-2.amazonaws.com/Prod', {
            params: {
              query: query
            },
            headers: {
              Authorization: user.signInUserSession.idToken.jwtToken
            },
          });
          setSources(response.data['sources']);
          setResponse(response.data['answer']);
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
      <Box sx={{ 
        display: 'flex', 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)', 
        minHeight: '100vh',
        position: 'relative',
      }}>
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
        <Box sx={{ 
          width: isMobile ? '80%' : '50%', 
          p: 3, 
          overflow: 'auto',
          background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
          backdropFilter: 'blur(10px)',
          borderRadius: '24px',
          margin: 2,
          marginLeft: isMobile ? 'auto' : 2,
          marginRight: isMobile ? 2 : 'auto',
        }}>
          <Typography 
            variant="h4" 
            gutterBottom 
            sx={{ 
              mb: 4,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              fontWeight: 700,
            }}
          >
            Welcome {user.signInUserSession.idToken.payload.given_name}
          </Typography>
          {errorMsg && (
            <Box sx={{ 
              p: 2, 
              mb: 3, 
              borderRadius: '12px', 
              background: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)',
              color: 'white',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            }}>
              <Typography variant="body1" fontWeight={600}>{errorMsg}</Typography>
            </Box>
          )}
          <Typography 
            variant="h5" 
            gutterBottom
            sx={{
              mb: 3,
              color: '#2d3748',
              fontWeight: 600,
            }}
          >
            Ask questions against all events and suggestions
          </Typography>
            <Box sx={{ mb: 4 }}>
              <form onSubmit={(e) => {
                handleSubmit(e);
                setQuery('');
              }}>
                <TextField
                  label="Enter a specific question about any event or any survey"
                  variant="outlined"
                  multiline
                  rows={isMobile ? 2 : 3} 
                  fullWidth
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (query.trim()) {
                        handleSubmit(e);
                        setQuery('');
                      }
                    }
                  }}
                  sx={{ 
                    mb: 3,
                    '& .MuiOutlinedInput-root': {
                      background: 'rgba(255, 255, 255, 0.9)',
                      borderRadius: '16px',
                      '& fieldset': {
                        border: '2px solid rgba(102, 126, 234, 0.2)',
                        borderRadius: '16px',
                      },
                      '&:hover fieldset': {
                        border: '2px solid rgba(102, 126, 234, 0.4)',
                      },
                      '&.Mui-focused fieldset': {
                        border: '2px solid #667eea',
                      },
                    },
                    '& .MuiInputLabel-root': {
                      color: '#4a5568',
                      fontWeight: 500,
                    },
                    '& .MuiInputBase-input': {
                      fontFamily: '"Inter", sans-serif',
                      fontSize: '1rem',
                    },
                  }}
                />
                <Button 
                  type="submit" 
                  variant="contained"
                  sx={{
                    minWidth: '160px',
                    p: 1.5,
                    borderRadius: '16px',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    fontSize: '1rem',
                    fontWeight: 600,
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                    transition: 'all 0.3s ease',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
                      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                    },
                  }}
                >
                  Submit
                </Button>
              </form>
            </Box>
            {submitLoading && (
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
            {submittedQuery && (
              <Typography 
                variant="h6" 
                sx={{ 
                  mb: 3,
                  color: '#2d3748',
                  fontWeight: 600,
                  p: 2,
                  borderRadius: '12px',
                  background: 'rgba(102, 126, 234, 0.1)',
                  border: '1px solid rgba(102, 126, 234, 0.2)',
                }}
              >
                {submittedQuery}
              </Typography>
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
                }
              }}
              maxRows={isMobile ? 10 : 12}
              fullWidth 
              value={response || ''}
              placeholder="Your answer will appear here..."
              sx={{
                mb: 3,
                '& .MuiInputBase-input': {
                  color: '#2d3748',
                  fontFamily: '"Inter", sans-serif',
                }
              }}
            />
            {sources && sources.length > 0 && (
              <Box sx={{ 
                p: 3, 
                borderRadius: '16px', 
                background: 'rgba(255, 255, 255, 0.9)',
                border: '1px solid rgba(102, 126, 234, 0.2)',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              }}>
                <Typography 
                  variant="h6" 
                  sx={{ 
                    mb: 2,
                    color: '#2d3748',
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    backgroundClip: 'text',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  Sources:
                </Typography>
                {sources.map((title, index) => (
                  <Box 
                    key={index}
                    sx={{ 
                      p: 1.5, 
                      mb: 1,
                      borderRadius: '8px', 
                      background: 'rgba(102, 126, 234, 0.1)',
                      color: '#2d3748',
                      fontSize: '0.95rem',
                      fontFamily: '"Inter", sans-serif',
                    }}
                  >
                    {title}
                  </Box>
                ))}
              </Box>
            )}
        </Box>
      </Box>
    </ThemeProvider>
  );
}

export default withAuthenticator(Conversational_qna);

