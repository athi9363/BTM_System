import React, { useState, useEffect } from 'react';
import { Container, Grid, Paper, Typography, Box } from '@mui/material';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { transactionAPI, walletAPI, alertAPI } from '../services/api';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

/**
 * Analytics Page
 * Data visualization and insights
 */
const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState({
    transactions: null,
    riskDistribution: null,
    alertsTrend: null,
  });

  useEffect(() => {
    fetchChartData();
  }, []);

  const fetchChartData = async () => {
    try {
      setLoading(true);

      const [txStats, walletStats, alertStats] = await Promise.all([
        transactionAPI.getStats({ timeRange: 168 }), // 7 days
        walletAPI.getStats(),
        alertAPI.getStats({ timeRange: 168 }),
      ]);

      // Prepare transaction volume chart data
      const txVolumeData = {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [
          {
            label: 'Transaction Volume (ETH)',
            data: [120, 150, 180, 140, 200, 160, 190], // Mock data - replace with real data
            borderColor: 'rgb(75, 192, 192)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            tension: 0.4,
          },
        ],
      };

      // Prepare risk distribution chart
      const riskData = {
        labels: ['Low', 'Medium', 'High', 'Critical'],
        datasets: [
          {
            label: 'Number of Wallets',
            data: [
              walletStats.data.byRiskLevel?.low || 0,
              walletStats.data.byRiskLevel?.medium || 0,
              walletStats.data.byRiskLevel?.high || 0,
              walletStats.data.byRiskLevel?.critical || 0,
            ],
            backgroundColor: [
              'rgba(76, 175, 80, 0.6)',
              'rgba(33, 150, 243, 0.6)',
              'rgba(255, 152, 0, 0.6)',
              'rgba(244, 67, 54, 0.6)',
            ],
          },
        ],
      };

      // Prepare alerts trend chart
      const alertsData = {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [
          {
            label: 'Alerts Generated',
            data: [15, 20, 12, 18, 25, 22, 19], // Mock data
            backgroundColor: 'rgba(255, 99, 132, 0.6)',
          },
        ],
      };

      setChartData({
        transactions: txVolumeData,
        riskDistribution: riskData,
        alertsTrend: alertsData,
      });
    } catch (err) {
      console.error('Failed to load chart data:', err);
    } finally {
      setLoading(false);
    }
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'top',
      },
    },
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box mb={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          Analytics
        </Typography>
        <Typography color="textSecondary">
          Visualize trends and patterns in blockchain activity
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Transaction Volume Chart */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Transaction Volume (7 Days)
            </Typography>
            {chartData.transactions && (
              <Line data={chartData.transactions} options={chartOptions} />
            )}
          </Paper>
        </Grid>

        {/* Risk Distribution Chart */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Wallet Risk Distribution
            </Typography>
            {chartData.riskDistribution && (
              <Bar data={chartData.riskDistribution} options={chartOptions} />
            )}
          </Paper>
        </Grid>

        {/* Alerts Trend Chart */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Alerts Trend (7 Days)
            </Typography>
            {chartData.alertsTrend && (
              <Bar data={chartData.alertsTrend} options={chartOptions} />
            )}
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Analytics;
