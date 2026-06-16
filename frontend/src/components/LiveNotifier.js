import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Snackbar,
  Alert,
  AlertTitle,
  Button,
  IconButton,
  Box,
  Typography,
} from '@mui/material';
import { Close as CloseIcon, Warning as AlertIcon } from '@mui/icons-material';

/**
 * Real-time Alert Notifier
 * Connects to the SSE backend endpoint and displays responsive toast notifications
 */
const LiveNotifier = () => {
  const [open, setOpen] = useState(false);
  const [alert, setAlert] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const feedUrl = `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1'}/alerts/feed`;
    let eventSource;

    const connectStream = () => {
      console.log('Connecting to live alerts feed at:', feedUrl);
      eventSource = new EventSource(feedUrl);

      eventSource.onmessage = (event) => {
        try {
          const newAlert = JSON.parse(event.data);
          console.log('Live Alert Received:', newAlert);
          
          // Trigger notification
          setAlert(newAlert);
          setOpen(true);

          // Synthesize audio notification chime based on alert severity
          playChime(newAlert.severity);
        } catch (err) {
          console.error('Failed to parse SSE event data:', err);
        }
      };

      eventSource.onerror = (err) => {
        console.warn('SSE alert feed connection lost. Reconnecting in 5s...', err);
        eventSource.close();
        setTimeout(connectStream, 5000);
      };
    };

    connectStream();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, []);

  /**
   * Synthesize a high-tech audio chime using Web Audio API
   */
  const playChime = (severity) => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      if (severity === 'critical') {
        // High tension chime (double-beep)
        osc1.frequency.setValueAtTime(880, ctx.currentTime); // A5
        osc2.frequency.setValueAtTime(1174.66, ctx.currentTime); // D6
        gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        
        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + 0.5);
        osc2.stop(ctx.currentTime + 0.5);
      } else if (severity === 'high') {
        // High alert single tone
        osc1.frequency.setValueAtTime(659.25, ctx.currentTime); // E5
        osc2.frequency.setValueAtTime(880.00, ctx.currentTime); // A5
        gainNode.gain.setValueAtTime(0.10, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        
        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + 0.4);
        osc2.stop(ctx.currentTime + 0.4);
      } else {
        // Neutral informational click/blip
        osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        gainNode.gain.setValueAtTime(0.06, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        
        osc1.start();
        osc1.stop(ctx.currentTime + 0.25);
      }
    } catch (e) {
      console.warn('Audio synthesis skipped:', e.message);
    }
  };

  const handleClose = (event, reason) => {
    if (reason === 'clickaway') return;
    setOpen(false);
  };

  const handleInspect = () => {
    if (alert && alert.walletAddress) {
      setOpen(false);
      navigate(`/search?address=${alert.walletAddress}`);
    }
  };

  const getAlertColor = (sev) => {
    const colors = {
      critical: 'error',
      high: 'warning',
      medium: 'info',
      low: 'success',
    };
    return colors[sev] || 'info';
  };

  if (!alert) return null;

  return (
    <Snackbar
      open={open}
      autoHideDuration={8000}
      onClose={handleClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      sx={{ zIndex: 1400 }}
    >
      <Alert
        variant="filled"
        severity={getAlertColor(alert.severity)}
        onClose={handleClose}
        icon={<AlertIcon />}
        action={
          <Box display="flex" alignItems="center" gap={1}>
            {alert.walletAddress && (
              <Button
                color="inherit"
                size="small"
                variant="outlined"
                onClick={handleInspect}
                sx={{
                  borderColor: 'rgba(255, 255, 255, 0.5)',
                  '&:hover': {
                    borderColor: '#ffffff',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  },
                }}
              >
                Inspect
              </Button>
            )}
            <IconButton size="small" aria-label="close" color="inherit" onClick={handleClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        }
        sx={{
          minWidth: '350px',
          maxWidth: '480px',
          boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <AlertTitle sx={{ fontWeight: 'bold' }}>
          LIVE THREAT DETECTED ({alert.severity.toUpperCase()})
        </AlertTitle>
        <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
          {alert.title}
        </Typography>
        <Typography variant="caption" color="rgba(255, 255, 255, 0.85)" display="block" sx={{ mt: 0.5 }}>
          {alert.description}
        </Typography>
      </Alert>
    </Snackbar>
  );
};

export default LiveNotifier;
