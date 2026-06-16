import React from 'react';
import { Box, Typography, LinearProgress, Chip } from '@mui/material';

/**
 * Risk Score Display Component
 * Visual representation of risk score
 */
const RiskScoreDisplay = ({ score, level, size = 'medium' }) => {
  const getRiskColor = (level) => {
    const colors = {
      low: '#4CAF50',
      medium: '#2196F3',
      high: '#FF9800',
      critical: '#F44336',
    };
    return colors[level] || '#9E9E9E';
  };

  const fontSize = {
    small: '2rem',
    medium: '3rem',
    large: '4rem',
  };

  return (
    <Box textAlign="center">
      <Typography
        variant="h2"
        component="div"
        style={{ color: getRiskColor(level), fontSize: fontSize[size] }}
        fontWeight="bold"
      >
        {score}
      </Typography>
      <Typography variant="caption" color="textSecondary">
        Risk Score
      </Typography>
      <Box mt={1}>
        <Chip
          label={level?.toUpperCase() || 'UNKNOWN'}
          style={{ backgroundColor: getRiskColor(level), color: 'white' }}
        />
      </Box>
      <Box mt={2}>
        <LinearProgress
          variant="determinate"
          value={score}
          sx={{
            height: 8,
            borderRadius: 4,
            '& .MuiLinearProgress-bar': {
              backgroundColor: getRiskColor(level),
            },
          }}
        />
      </Box>
    </Box>
  );
};

export default RiskScoreDisplay;
