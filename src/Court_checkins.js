import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Amplify } from 'aws-amplify';
import { withAuthenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import awsExports from './aws-exports';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import {
  CircularProgress, Box, Button, Grid, Paper, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, useMediaQuery, useTheme, IconButton
} from '@mui/material';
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
          padding: '6px 16px',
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
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 600,
          color: '#2d3748',
          borderBottom: '2px solid rgba(102, 126, 234, 0.2)',
        },
        body: {
          color: '#4a5568',
        },
      },
    },
  },
});

const Court_checkins = ({ signOut, user }) => {
  const [submitLoading, setSubmitLoading] = useState(false);
  const [reviewDate, setReviewDate] = useState('');
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState(null);
  const [tennisCheckins, setTennisCheckins] = useState(null);
  const [pickleballCheckins, setPickleballCheckins] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [summaryLoading, setCheckinsLoading] = useState(false);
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
  
  useEffect(() => {
    const initialDataTennis = '[{"business_name": "", "checkin_timestamp": "", "player_name": "", "court_number": ""}]'
    const initialDataPickle = '[{"business_name": "", "checkin_timestamp": "", "player_name": "", "court_number": ""}]'
    setTennisCheckins(JSON.parse(initialDataTennis));
    setPickleballCheckins(JSON.parse(initialDataPickle));

    // Call list court checkins API
    const getAllCheckins = async () => {
      setCheckinsLoading(true);

      const url1 = 'https://hdv5dh94pi.execute-api.us-west-2.amazonaws.com/Prod';

      axios.get(url1, {
        params: {
          keep_warm: "false"
        },
        headers: {
          Authorization: user.signInUserSession.idToken.jwtToken
        }
      })
      .then(response => {
        if (response.data.tennis && response.data.tennis.length > 0) {
          setTennisCheckins(response.data.tennis);
        }
        if (response.data.pickleball && response.data.pickleball.length > 0) {
          setPickleballCheckins(response.data.pickleball);
        }
        setErrorMsg(null);
        setCheckinsLoading(false);
      })
      .catch(error => {
        console.error('Error:', error);
        setErrorMsg(error.message);
        setTennisCheckins(null);
      });
    };

    getAllCheckins();

  }, []);


  const formatDate = (timestamp) => {
    if (timestamp == '') {
      return '';
    }
    const date = new Date(parseInt(timestamp) * 1000);  // Convert Unix timestamp to milliseconds
    return date.toLocaleString();  // Converts to local date string
  };

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ 
        display: 'flex', 
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)',
      }}>
        {!isMobile && (
          <Button 
            variant="contained" 
            sx={{ 
              position: 'absolute', 
              top: 16, 
              right: 16, 
              zIndex: 1000,
              background: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #e55555 0%, #d63031 100%)',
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
              maxWidth: '1200px',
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
                mb: 4,
                fontWeight: 600,
                color: '#2d3748',
                textAlign: 'center',
              }}
            >
              Court Check-ins
            </Typography>
            
            <Grid container spacing={isMobile ? 2 : 4} sx={{ mb: 4 }}>
              <Grid item xs={12} md={6}>
                <Paper 
                  sx={{ 
                    p: 3,
                    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.8) 100%)',
                    height: '100%',
                  }}
                >
                  <Typography 
                    variant="h5" 
                    gutterBottom
                    sx={{
                      fontWeight: 600,
                      color: '#2d3748',
                      mb: 3,
                      textAlign: 'center',
                    }}
                  >
                    Tennis
                  </Typography>
                  {summaryLoading && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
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
                    </Box>
                  )}
                  {tennisCheckins && (
                    <TableContainer
                      sx={{
                        borderRadius: '12px',
                        overflow: 'hidden',
                        border: '1px solid rgba(102, 126, 234, 0.1)',
                      }}
                    >
                      <Table aria-label="tennis checkin table">
                        <TableHead>
                          <TableRow
                            sx={{
                              background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
                            }}
                          >
                            {tennisCheckins.length > 0 && Object.keys(tennisCheckins[0]).map((key) => (
                              <TableCell 
                                key={key}
                                sx={{
                                  fontWeight: 700,
                                  fontSize: '0.9rem',
                                  color: '#2d3748',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.05em',
                                }}
                              >
                                {key.replace('_', ' ')}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {tennisCheckins.map((item, index) => (
                            <TableRow 
                              key={index}
                              sx={{
                                '&:nth-of-type(odd)': {
                                  backgroundColor: 'rgba(102, 126, 234, 0.03)',
                                },
                                '&:hover': {
                                  backgroundColor: 'rgba(102, 126, 234, 0.08)',
                                },
                                transition: 'background-color 0.2s ease',
                              }}
                            >
                              {Object.entries(item).map(([key, val], i) => (
                                <TableCell 
                                  key={i}
                                  sx={{
                                    fontSize: '0.9rem',
                                    color: '#4a5568',
                                  }}
                                >
                                  {key === 'checkin_timestamp' ? formatDate(val) : val}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </Paper>
              </Grid>
              <Grid item xs={12} md={6}>
                <Paper 
                  sx={{ 
                    p: 3,
                    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.8) 100%)',
                    height: '100%',
                  }}
                >
                  <Typography 
                    variant="h5" 
                    gutterBottom
                    sx={{
                      fontWeight: 600,
                      color: '#2d3748',
                      mb: 3,
                      textAlign: 'center',
                    }}
                  >
                    Pickleball
                  </Typography>
                  {summaryLoading && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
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
                    </Box>
                  )}
                  {pickleballCheckins && (
                    <TableContainer
                      sx={{
                        borderRadius: '12px',
                        overflow: 'hidden',
                        border: '1px solid rgba(102, 126, 234, 0.1)',
                      }}
                    >
                      <Table aria-label="pickleball checkin table">
                        <TableHead>
                          <TableRow
                            sx={{
                              background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
                            }}
                          >
                            {pickleballCheckins.length > 0 && Object.keys(pickleballCheckins[0]).map((key) => (
                              <TableCell 
                                key={key}
                                sx={{
                                  fontWeight: 700,
                                  fontSize: '0.9rem',
                                  color: '#2d3748',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.05em',
                                }}
                              >
                                {key.replace('_', ' ')}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {pickleballCheckins.map((item, index) => (
                            <TableRow 
                              key={index}
                              sx={{
                                '&:nth-of-type(odd)': {
                                  backgroundColor: 'rgba(102, 126, 234, 0.03)',
                                },
                                '&:hover': {
                                  backgroundColor: 'rgba(102, 126, 234, 0.08)',
                                },
                                transition: 'background-color 0.2s ease',
                              }}
                            >
                              {Object.entries(item).map(([key, val], i) => (
                                <TableCell 
                                  key={i}
                                  sx={{
                                    fontSize: '0.9rem',
                                    color: '#4a5568',
                                  }}
                                >
                                  {key === 'checkin_timestamp' ? formatDate(val) : val}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </Paper>
              </Grid>
            </Grid>
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

export default withAuthenticator(Court_checkins);