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
import { useNavigate } from "react-router-dom";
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

const Events_summary = ({ signOut, user }) => {
  const [selectedTile, setSelectedTile] = useState(null);
  const [selectedTile2, setSelectedTile2] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [reviewDate, setReviewDate] = useState('');
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState(null);
  const [summary, setSummary] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [externalData, setExternalData] = useState(null);
  const [dateFolders, setDateFolders] = useState(null);
  const [eventName, setEventName] = useState(null);
  const [reviewCount, setReviewCount] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const business_name = user.signInUserSession.idToken.payload['cognito:groups']?.filter(group => group !== 'tennis-admin');
  const jwtToken = user.signInUserSession.idToken.jwtToken;
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm')); 
  const createEventPage = `/Create_event`;
  const navigate = useNavigate();

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  // Call page load API
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const res = await axios.get('https://xd65osve7l.execute-api.us-west-2.amazonaws.com/Prod', {
          params: {
            get_events: 'True',
            keep_warm: 'false'
          },           
          headers: {
            Authorization: jwtToken
          },
        });
        setExternalData(res.data);
        setErrorMsg(null);
        setPageLoading(false);
      } catch (error) {
        console.error('Error:', error);
        setErrorMsg(error.message);
        alert('Session expired! Please refresh the page and try again.');
      }
    };

    fetchInitialData();

  }, []);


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

// Retrieve the date based sub-folders under the event folders
const handleTileClick1 = async (index, eventName) => {
  setSelectedTile(index);
  setSummary(null);
  setRecommendations(null);
  setEventName(eventName);
  setPageLoading(true);

  try {
    const res = await axios.get('https://u1z1f2m7z4.execute-api.us-west-2.amazonaws.com/Prod', {
      params: {
        event_name: eventName,
        keep_warm: 'false'
      },  
      headers: {
          Authorization: jwtToken
        },
      });
    setDateFolders(res.data);
    setErrorMsg(null);
    setPageLoading(false);
  } catch (error) {
    console.error('Error:', error);
    setErrorMsg(error.message);
    alert('Session expired! Please refresh the page and try again.');
  }
}

// Call LLM Summary API
  const handleTileClick2 = async (index, asAtDate) => {
    setSummaryLoading(true);
    setSummary(null);
    setRecommendations(null);
    setSelectedTile2(index);
    setReviewDate(asAtDate);

    // Call LLM Summary API
    const url1 = 'https://foy4lujjik.execute-api.us-west-2.amazonaws.com/Prod';

    axios.get(url1, {
      params: {
        date_range: asAtDate,
        event_name: eventName
      },
      headers: {
        Authorization: jwtToken
      }
    })
    .then(response => {
      const llmResponse = response.data;
      const llmText = splitLLMResult(llmResponse.llm_text);
      setReviewCount(llmResponse.review_count);
      setSummary(llmText.Summary);
      setRecommendations(llmText.Recommendations);
      setErrorMsg(null);
      setSummaryLoading(false);
    })
    .catch(error => {
      console.error('Error:', error);
      setErrorMsg(error.message);
      setSummary(null);
      alert('Session expired! Please refresh the page and try again.');
    });
  }

  const createEvent = async (event) => {
    navigate(createEventPage);
  }

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ 
        display: 'flex', 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)', 
        minHeight: '100vh',
        position: 'relative',
      }}>
        {!isMobile && (
          <>
            <Button
              variant="contained"
              sx={{ 
                position: 'absolute', 
                top: 16, 
                right: 120, 
                background: 'linear-gradient(135deg, #2c3e50 0%, #3498db 100%)',
                borderRadius: '12px',
                zIndex: 1000,
                '&:hover': {
                  background: 'linear-gradient(135deg, #34495e 0%, #2980b9 100%)',
                  transform: 'translateY(-2px)',
                }
              }}
              onClick={createEvent}
            >
              New event
            </Button>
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
          </>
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
          width: '80%', 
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
            Analyze feedback on events
          </Typography>
          {pageLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress 
                sx={{
                  color: '#667eea',
                  '& .MuiCircularProgress-circle': {
                    strokeLinecap: 'round',
                  },
                }}
                size={48}
                thickness={4}
              />
            </Box>
          )}
          {externalData && (
          <Box sx={{ 
            display: 'flex', 
            flexWrap: 'wrap', 
            mb: 6, 
            gap: 2,
          }}>
          {externalData["Subfolders"].map((subfolder, index) => {
              const date = new Date(subfolder.substring(0, 4), subfolder.substring(4, 6) - 1, subfolder.substring(6, 8));
      
              const isValidDate = (date) => !isNaN(date.getTime());
      
              if (!isValidDate(date) && subfolder !== 'vanilla') {
                  return (
                      <Button
                          key={index}
                          variant={selectedTile === index ? "contained" : "outlined"}
                          sx={{
                              minWidth: '200px',
                              width: 'max-content',
                              p: 1.5,
                              borderRadius: '16px',
                              background: selectedTile === index 
                                ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
                                : 'rgba(255, 255, 255, 0.9)',
                              color: selectedTile === index ? 'white' : '#2d3748',
                              border: selectedTile === index 
                                ? 'none' 
                                : '2px solid rgba(102, 126, 234, 0.2)',
                              fontSize: '1.1rem',
                              fontWeight: 600,
                              boxShadow: selectedTile === index 
                                ? '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
                                : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                              transition: 'all 0.3s ease',
                              textTransform: 'none',
                              '&:hover': {
                                  transform: 'translateY(-4px)',
                                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                                  background: selectedTile === index 
                                    ? 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)'
                                    : 'rgba(255, 255, 255, 1)',
                              },
                          }}
                          onClick={() => handleTileClick1(index, subfolder)}
                      >
                          {subfolder}
                      </Button>
                  );
              } else {
                  return null;
              }
          })}
        </Box>      
          )}
          {dateFolders && (
          <Box sx={{ 
            display: 'flex', 
            mb: 6, 
            gap: 2, 
            flexWrap: 'wrap',
          }}> 
            {dateFolders["Subfolders"].map((subfolder, index) => {
                const date = new Date(subfolder.substring(0, 4), subfolder.substring(4, 6) - 1);
                const options = { year: 'numeric', month: 'short' };
                const formattedDate = date.toLocaleDateString(undefined, options);
                // Function to check if the date is valid
                const isValidDate = (date) => !isNaN(date.getTime());

                // Check if the date is valid before rendering the button
                if (isValidDate(date)) {
                    return (
                        <Button
                            key={index}
                            variant={selectedTile2 === index ? "contained" : "outlined"}
                          sx={{
                              minWidth: '200px',
                              width: 'max-content',
                              p: 1.5,
                              borderRadius: '16px',
                              background: selectedTile2 === index 
                                ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
                                : 'rgba(255, 255, 255, 0.9)',
                              color: selectedTile2 === index ? 'white' : '#2d3748',
                              border: selectedTile2 === index 
                                ? 'none' 
                                : '2px solid rgba(102, 126, 234, 0.2)',
                              fontSize: '1.1rem',
                              fontWeight: 600,
                              boxShadow: selectedTile2 === index 
                                ? '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
                                : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                              transition: 'all 0.3s ease',
                              textTransform: 'none',
                              '&:hover': {
                                  transform: 'translateY(-4px)',
                                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                                  background: selectedTile2 === index 
                                    ? 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)'
                                    : 'rgba(255, 255, 255, 1)',
                              },
                          }}
                            onClick={() => handleTileClick2(index, subfolder)}
                        >
                            {formattedDate}
                        </Button>
                    );
                } else {
                    // Return null or another component if the date is invalid
                    return null;
                }
            })}
          </Box>
          )}
          <Dashboard
            summaryLoading={summaryLoading}
            summary={summary}
            recommendations={recommendations}
            reviewDate={reviewDate}
            jwtToken={jwtToken}
            eventName={eventName}
            reviewCount={reviewCount}
          />
        </Box>
      </Box>
    </ThemeProvider>
  );
}

export default withAuthenticator(Events_summary);

