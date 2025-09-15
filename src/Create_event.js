import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Amplify } from 'aws-amplify';
import { withAuthenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import awsExports from './aws-exports';
import DeleteIcon from '@mui/icons-material/Delete';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { 
  ThemeProvider, 
  createTheme,
  Box, 
  Button, 
  Typography, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow,
  TextField, 
  Checkbox,
  useMediaQuery, 
  useTheme,
  CircularProgress,
  IconButton,
  Paper } from '@mui/material';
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
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '12px',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            '& fieldset': {
              borderColor: 'rgba(0, 0, 0, 0.1)',
            },
            '&:hover fieldset': {
              borderColor: '#667eea',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#667eea',
              borderWidth: '2px',
            },
          },
        },
      },
    },
  },
});

const Create_event = ({ signOut, user }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const business_name = user.signInUserSession.idToken.payload['cognito:groups']?.filter(group => group !== 'tennis-admin');
  const jwtToken = user.signInUserSession.idToken.jwtToken;
  const theme = useTheme();
  const eventSummaryPage = `/Events_summary`;
  const navigate = useNavigate();
  const [selectedEvent, setSelectedEvent] = useState('');
  const [newEventName, setNewEventName] = useState('');  
  const [events, setEvents] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [pageLoading, setPageLoading] = useState(false);
  
  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const eventSummary = async (event) => {
    navigate(eventSummaryPage);
  }

   //  Populate event list by getting events from the database
  useEffect(() => {
    setPageLoading(true);
    const fetchEvents = async () => {
      try {
        const res = await axios.get('https://ozzxo9l5r1.execute-api.us-west-2.amazonaws.com/Prod', {         
          headers: {
            Authorization: jwtToken
          },
        });
        const activeEvent = res.data.find(event => event.active === 'Y');
        setSelectedEvent(activeEvent);
        setEvents(res.data);
        setErrorMsg(null);
        setPageLoading(false);
      } catch (error) {
        console.error('Error:', error);
        setErrorMsg(error.message);
      }
    };

    fetchEvents();

  }, []); 
  
  const saveEventToBackend = async (event) => {
    console.log("Saving event to backend:", event.friendly_name);
    try {
      const res = await axios.put('https://ozzxo9l5r1.execute-api.us-west-2.amazonaws.com/Prod', 
      {
        event_name: event.friendly_name,
        active: event.active,
        auth_token: jwtToken
      },           
      {
        headers: {
          Authorization: jwtToken
        },
      }
    );    
    const responseObj = JSON.parse(res.data.body);
    event.event_url = responseObj.event_url;

    setErrorMsg(null);
    } catch (error) {
      console.error('Error:', error);
      setErrorMsg(error.message);
    }

    return event;
  };

  const handleSaveNewEvent = async () => {
    if (newEventName.trim() === '') {
      alert('Event name cannot be empty.');
      return;
    }

    const newEvent = {friendly_name: newEventName, active: 'N'};

    // Save the new event to the backend
    const savedEvent = await saveEventToBackend(newEvent);

  // Update the local state to include the new event
    setEvents([...events, savedEvent]);
    // Clear the input field
    setNewEventName('');
};

const handleNewEventNameChange = (event) => {
  setNewEventName(event.target.value);
};

const handleSetActive = (eventName) => {
  const activatedEvent = (events.find(event => event.friendly_name === eventName));
  activatedEvent.active = 'Y'
  setSelectedEvent(activatedEvent);
  saveEventToBackend(activatedEvent);
};

const handleDeleteEvent = (eventName) => {
  // Delete the event from the backend
  deleteEventFromBackend(eventName);
  // Update the local state to remove the deleted event
  setEvents(events.filter(event => event.friendly_name !== eventName));
};

const deleteEventFromBackend = async (eventName) => {
  console.log("Deleting event from backend:", eventName);
  try {
    const res = await axios.delete('https://ozzxo9l5r1.execute-api.us-west-2.amazonaws.com/Prod', {
      headers: {
        Authorization: jwtToken
      },
      params: {
        event_name: eventName
      }
    });
  } catch (error) {
    console.error(error);
  }
};

const handleCopyUrl = async (friendly_name) => {
  try {
    const event = events.find(event => event.friendly_name === friendly_name);
    await navigator.clipboard.writeText(event.event_url.replace(/['"]+/g, ''));
    alert('URL copied to clipboard!');
  } catch (err) {
    console.error('Failed to copy URL: ', err);
    alert('Failed to copy URL');
  }
};

return (
  <ThemeProvider theme={theme}>
    <Box sx={{ 
      display: 'flex', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)', 
      minHeight: '100vh',
      position: 'relative',
    }}>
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
        onClick={eventSummary}
      >
        Back to Events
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
      <Sidepanel isOpen={isSidebarOpen} toggleSidebar={toggleSidebar} business_name={business_name} />
      <Box sx={{ 
        width: '80%', 
        p: 3, 
        overflow: 'auto',
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
        backdropFilter: 'blur(10px)',
        borderRadius: '24px',
        margin: 2,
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
        <Typography 
          sx={{ 
            mb: 5,
            color: '#2d3748',
            fontWeight: 600,
          }} 
          variant="h5" 
          gutterBottom
        >
          Create or Update Event
        </Typography>
        <Box sx={{ 
          mb: 4, 
          display: 'flex', 
          gap: 2, 
          width: '100%',
          maxWidth: '600px',
          alignItems: 'flex-end',
        }}>
          {pageLoading && (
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
          <TextField
            label="New Event Name"
            variant="outlined"
            value={newEventName}
            onChange={handleNewEventNameChange}
            sx={{ 
              flexGrow: 1,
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
              '& .MuiInputLabel-root': {
                color: '#4a5568',
                '&.Mui-focused': {
                  color: '#667eea',
                },
              },
            }}
          />
          <Button 
            variant="contained" 
            sx={{
              background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
              borderRadius: '12px',
              px: 4,
              py: 2,
              '&:hover': {
                background: 'linear-gradient(135deg, #3498db 0%, #2ecc71 100%)',
                transform: 'translateY(-2px)',
              }
            }}
            onClick={handleSaveNewEvent}
          >
            Save
          </Button>
        </Box>        
        <TableContainer 
          component={Paper} 
          sx={{ 
            width: '100%',
            maxWidth: '800px',
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '20px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          }}
        >
            <Table aria-label="events table">
              <TableHead>
                <TableRow>
                  <TableCell 
                    sx={{ 
                      fontWeight: 700,
                      fontSize: '1.1rem',
                      color: '#2d3748',
                      borderBottom: '2px solid rgba(102, 126, 234, 0.2)',
                    }}
                  >
                    Event Name
                  </TableCell>
                  <TableCell 
                    align="center"
                    sx={{ 
                      fontWeight: 700,
                      fontSize: '1.1rem',
                      color: '#2d3748',
                      borderBottom: '2px solid rgba(102, 126, 234, 0.2)',
                    }}
                  >
                    Active?
                  </TableCell>
                  <TableCell 
                    align="center"
                    sx={{ 
                      fontWeight: 700,
                      fontSize: '1.1rem',
                      color: '#2d3748',
                      borderBottom: '2px solid rgba(102, 126, 234, 0.2)',
                    }}
                  >
                    Copy URL
                  </TableCell>
                  <TableCell 
                    align="center"
                    sx={{ 
                      fontWeight: 700,
                      fontSize: '1.1rem',
                      color: '#2d3748',
                      borderBottom: '2px solid rgba(102, 126, 234, 0.2)',
                    }}
                  >
                    Delete
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {events && events.map((event, index) => (
                  <TableRow
                    key={event.friendly_name}
                    sx={{ 
                      '&:last-child td, &:last-child th': { border: 0 },
                      '&:hover': {
                        backgroundColor: 'rgba(102, 126, 234, 0.05)',
                      },
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <TableCell 
                      component="th" 
                      scope="row"
                      sx={{
                        fontSize: '1rem',
                        fontWeight: 500,
                        color: '#2d3748',
                      }}
                    >
                      {event.friendly_name}
                    </TableCell>
                    <TableCell align="center">
                      <Checkbox
                        sx={{
                          color: '#667eea',
                          '&.Mui-checked': {
                            color: '#667eea',
                          },
                          '&:hover': {
                            backgroundColor: 'rgba(102, 126, 234, 0.1)',
                          },
                        }}
                        checked={selectedEvent && selectedEvent.friendly_name === event.friendly_name}
                        onChange={() => handleSetActive(event.friendly_name)}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Button
                          sx={{ 
                            color: '#4facfe',
                            fontWeight: 600,
                            borderRadius: '8px',
                            textTransform: 'none',
                            '&:hover': {
                              backgroundColor: 'rgba(79, 172, 254, 0.1)',
                              transform: 'translateY(-1px)',
                            }
                          }}
                          startIcon={<ContentCopyIcon />}
                          onClick={() => handleCopyUrl(event.friendly_name)}
                        >
                          Copy URL
                      </Button>
                    </TableCell>
                    <TableCell align="center">
                      <IconButton 
                        onClick={() => handleDeleteEvent(event.friendly_name)}
                        sx={{
                          color: '#ff6b6b',
                          borderRadius: '8px',
                          '&:hover': {
                            backgroundColor: 'rgba(255, 107, 107, 0.1)',
                            transform: 'translateY(-1px)',
                          }
                        }}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
      </Box>
    </Box>
  </ThemeProvider>
);
}

export default withAuthenticator(Create_event);

