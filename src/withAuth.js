import React, { useState, useEffect } from 'react';
import { Amplify } from 'aws-amplify';
import { fetchAuthSession } from 'aws-amplify/auth';
import { withAuthenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import { Box, CircularProgress } from '@mui/material';
import awsExports from './aws-exports';

Amplify.configure(awsExports);

const withAuth = (WrappedComponent) => {
  const AuthenticatedComponent = ({ signOut, user }) => {
    const [compatUser, setCompatUser] = useState(
      user?.signInUserSession ? user : null
    );

    useEffect(() => {
      if (user?.signInUserSession) {
        setCompatUser(user);
        return;
      }
      let mounted = true;
      fetchAuthSession()
        .then((session) => {
          if (!mounted) return;
          const idToken = session?.tokens?.idToken;
          setCompatUser({
            ...user,
            signInUserSession: {
              idToken: {
                jwtToken: idToken ? idToken.toString() : '',
                payload: idToken ? idToken.payload : {},
              },
            },
          });
        })
        .catch((err) => {
          console.error('Error fetching auth session:', err);
          if (!mounted) return;
          setCompatUser({
            ...user,
            signInUserSession: {
              idToken: {
                jwtToken: '',
                payload: {},
              },
            },
          });
        });
      return () => {
        mounted = false;
      };
    }, [user]);

    if (!compatUser) {
      return (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '100vh',
            background:
              'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #4facfe 100%)',
          }}
        >
          <CircularProgress sx={{ color: '#ffffff' }} size={48} thickness={4} />
        </Box>
      );
    }

    return <WrappedComponent signOut={signOut} user={compatUser} />;
  };

  return withAuthenticator(AuthenticatedComponent);
};

export default withAuth;
