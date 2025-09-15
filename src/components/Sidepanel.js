import React from 'react';
import { Box, Button, Typography, Paper, List, ListItem, ListItemIcon, useMediaQuery, useTheme } from '@mui/material';
import { Link } from 'react-router-dom';
import LocalActivityIcon from '@mui/icons-material/LocalActivity';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import AssignmentIcon from '@mui/icons-material/Assignment';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import ChatIcon from '@mui/icons-material/Chat';
import SportsTennisIcon from '@mui/icons-material/SportsTennis';
import PulseLogo from '../images/PulseLogo.png';

const Sidepanel = ({ business_name, isOpen, toggleSidebar }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Box component={Paper} 
         elevation={0}
         sx={{ 
           display: 'flex', 
           flexDirection: 'column',
           justifyContent: 'space-between',
           width: isMobile ? '100%' : '20%',
           p: 3, 
           height: '100%', 
           background: 'linear-gradient(135deg, #2c3e50 0%, #34495e 100%)',
           color: 'white',
           position: isMobile ? 'absolute' : 'relative',
           zIndex: isMobile ? 'modal' : 'inherit',
           transform: isMobile ? `translateX(${isOpen ? '0' : '-100%'})` : 'none',
           transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
           borderRadius: isMobile ? '0' : '24px',
           margin: isMobile ? 0 : 2,
           marginRight: isMobile ? 0 : 0,
           boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
           border: '1px solid rgba(255, 255, 255, 0.1)',
           backdropFilter: 'blur(10px)',
         }}
    >
      <div>
        <Typography 
          variant="h4" 
          gutterBottom 
          sx={{
            background: 'linear-gradient(135deg, #667eea 0%, #f5f2f8ff 100%)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: 800,
            mb: 4,
            letterSpacing: '-0.02em',
          }}
        >
          {business_name}
        </Typography>
        <List sx={{ '& .MuiListItem-root': { borderRadius: '12px', mb: 1 } }}>
          <ListItem 
            sx={{ 
              mb: 2,
              p: 2,
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'rgba(255, 255, 255, 0.1)',
                transform: 'translateX(8px)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
              }
            }}
          >
            <ListItemIcon>
              <ThumbUpIcon sx={{ 
                color: '#4facfe',
                fontSize: '1.5rem',
                filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2))',
              }}/>
            </ListItemIcon>
            <Link 
              to="/" 
              style={{ 
                color: 'white', 
                textDecoration: 'none',
                fontSize: '1.1rem',
                fontWeight: 500,
                letterSpacing: '0.01em',
              }}
            >
              Suggestion Box
            </Link>
          </ListItem>
          <ListItem 
            sx={{ 
              mb: 2,
              p: 2,
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'rgba(255, 255, 255, 0.1)',
                transform: 'translateX(8px)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
              }
            }}
          >
            <ListItemIcon>
              <LocalActivityIcon sx={{ 
                color: '#f093fb',
                fontSize: '1.5rem',
                filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2))',
              }}/>
            </ListItemIcon>
            <Link 
              to="/Events_summary" 
              style={{ 
                color: 'white', 
                textDecoration: 'none',
                fontSize: '1.1rem',
                fontWeight: 500,
                letterSpacing: '0.01em',
              }}
            >
              Events Feedback
            </Link>
          </ListItem>
          <ListItem 
            sx={{ 
              mb: 2,
              p: 2,
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'rgba(255, 255, 255, 0.1)',
                transform: 'translateX(8px)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
              }
            }}
          >
            <ListItemIcon>
              <AssignmentIcon sx={{ 
                color: '#00f2fe',
                fontSize: '1.5rem',
                filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2))',
              }}/>
            </ListItemIcon>
            <Link 
              to="/Ad_hoc_summary" 
              style={{ 
                color: 'white', 
                textDecoration: 'none',
                fontSize: '1.1rem',
                fontWeight: 500,
                letterSpacing: '0.01em',
              }}
            >
              Ad-hoc Summary
            </Link>
          </ListItem>
          <ListItem 
            sx={{ 
              mb: 2,
              p: 2,
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'rgba(255, 255, 255, 0.1)',
                transform: 'translateX(8px)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
              }
            }}
          >
            <ListItemIcon>
              <ChatIcon sx={{ 
                color: '#feca57',
                fontSize: '1.5rem',
                filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2))',
              }}/>
            </ListItemIcon>
            <Link 
              to="/Conversational_qna" 
              style={{ 
                color: 'white', 
                textDecoration: 'none',
                fontSize: '1.1rem',
                fontWeight: 500,
                letterSpacing: '0.01em',
              }}
            >
              Chat with AI
            </Link>
          </ListItem>
          <ListItem 
            sx={{ 
              mb: 2,
              p: 2,
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'rgba(255, 255, 255, 0.1)',
                transform: 'translateX(8px)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
              }
            }}
          >
            <ListItemIcon>
              <SportsTennisIcon sx={{ 
                color: '#ff6b6b',
                fontSize: '1.5rem',
                filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2))',
              }}/>
            </ListItemIcon>
            <Link 
              to="/Court_checkins" 
              style={{ 
                color: 'white', 
                textDecoration: 'none',
                fontSize: '1.1rem',
                fontWeight: 500,
                letterSpacing: '0.01em',
              }}
            >
              Court Check-ins
            </Link>
          </ListItem>
        </List>
      </div>
      <div style={{ textAlign: 'center' }}>
        <img 
          src={PulseLogo} 
          alt="Logo" 
          style={{ 
            alignSelf: 'center', 
            maxWidth: '80%', 
            height: 'auto',
            filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3))',
            borderRadius: '12px',
          }} 
        />
      </div>
      {isMobile && (
        <Button 
          onClick={toggleSidebar} 
          sx={{ 
            color: 'white', 
            position: 'absolute', 
            top: 16, 
            right: 16,
            minWidth: 'auto',
            p: 1,
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.1)',
            '&:hover': {
              background: 'rgba(255, 255, 255, 0.2)',
            }
          }}
        >
          ✕
        </Button>
      )}
    </Box>
  );
};

export default Sidepanel;
