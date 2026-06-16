# Blockchain Transaction Monitoring System
## Mini Chainalysis Platform

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Node](https://img.shields.io/badge/node-v18+-green.svg)
![React](https://img.shields.io/badge/react-18.2.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

A comprehensive blockchain transaction monitoring and risk analysis system that tracks Ethereum/Polygon transactions, analyzes wallet behavior, and generates security alerts similar to Chainalysis.

## 🚀 Features

- **Real-time Blockchain Monitoring**: Continuously fetch and store blockchain transactions
- **Risk Analysis Engine**: AI-powered wallet behavior analysis and risk scoring (0-100)
- **Alert System**: Automated alerts for high-risk activities with email notifications
- **REST API**: Comprehensive API for all system operations
- **React Dashboard**: Modern, responsive UI with real-time data visualization
- **Smart Contract**: Optional on-chain blacklist registry
- **Scalable Architecture**: Production-ready with error handling and retry logic

## 📊 System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React)                         │
│  Dashboard | Wallet Search | Alerts | Analytics             │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API
┌────────────────────┴────────────────────────────────────────┐
│                  Backend (Node.js/Express)                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Blockchain  │  │  Risk        │  │  Alert       │      │
│  │  Monitor     │──│  Analyzer    │──│  Service     │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────┴────────────────────────────────────────┐
│              Database (MongoDB)                              │
│  Transactions | Wallets | Risk Scores | Alerts              │
└─────────────────────────────────────────────────────────────┘
```

## 🛠️ Tech Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **Ethers.js** - Blockchain interaction
- **MongoDB** - Database
- **Mongoose** - ODM
- **Winston** - Logging
- **Node-cron** - Scheduled jobs

### Frontend
- **React** - UI framework
- **Material-UI** - Component library
- **Chart.js** - Data visualization
- **Axios** - HTTP client
- **React Router** - Navigation

### Smart Contract
- **Solidity** - Smart contract language
- **Hardhat/Truffle** - Development framework (optional)

## 📦 Installation

### Prerequisites
- Node.js v18+ and npm
- MongoDB v5+
- Ethereum RPC URL (Infura, Alchemy, or QuickNode)

### Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Edit .env with your configuration
# - Add your MongoDB URI
# - Add your Ethereum/Polygon RPC URL
# - Configure other settings

# Run the application
npm run dev
```

### Frontend Setup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Start development server
npm start
```

## ⚙️ Configuration

### Backend Environment Variables

```env
# Server
PORT=5000
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/blockchain_monitor

# Blockchain RPC
ETHEREUM_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
POLYGON_RPC_URL=https://polygon-mainnet.g.alchemy.com/v2/YOUR_API_KEY
ACTIVE_CHAIN=ethereum

# Risk Thresholds
HIGH_RISK_THRESHOLD=70
MEDIUM_RISK_THRESHOLD=40
HIGH_VOLUME_THRESHOLD=100
FREQUENT_TX_THRESHOLD=50

# Email Alerts
ENABLE_EMAIL_ALERTS=false
EMAIL_HOST=smtp.gmail.com
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
```

### Frontend Environment Variables

```env
REACT_APP_API_URL=http://localhost:5000/api/v1
```

## 🔍 Risk Analysis Model

The system calculates a comprehensive risk score (0-100) based on five key factors:

### Risk Factors & Weights

1. **Transaction Frequency (15%)** - Detects abnormally high transaction rates
2. **Transaction Volume (25%)** - Identifies large value transfers
3. **Small Transfer Pattern (15%)** - Flags potential mixing/layering activities
4. **New Wallet Large Transfer (20%)** - Catches suspicious new wallet behavior
5. **Flagged Wallet Interaction (25%)** - Tracks connections to known bad actors

### Risk Levels

- **Low (0-29)**: Normal activity
- **Medium (30-49)**: Moderate risk indicators
- **High (50-69)**: Significant risk factors
- **Critical (70-100)**: Severe risk, immediate attention required

### Calculation Formula

```
Risk Score = Σ (Factor Score × Weight)
```

Example:
```
Score = (50 × 0.15) + (80 × 0.25) + (30 × 0.15) + (0 × 0.20) + (100 × 0.25)
      = 7.5 + 20 + 4.5 + 0 + 25
      = 57 (High Risk)
```

## 📡 API Documentation

### Base URL
```
http://localhost:5000/api/v1
```

### Endpoints

#### Transactions
```http
GET    /transactions              # Get all transactions (paginated)
GET    /transactions/:hash        # Get transaction by hash
GET    /transactions/wallet/:address  # Get wallet transactions
GET    /transactions/stats/general    # Get transaction statistics
```

#### Wallets
```http
GET    /wallets                   # Get all wallets (paginated)
GET    /wallets/:address          # Get wallet profile
POST   /wallets/:address/analyze  # Analyze wallet risk
GET    /wallets/:address/risk-history  # Get risk score history
GET    /wallets/stats/general     # Get wallet statistics
```

#### Alerts
```http
GET    /alerts                    # Get all alerts (paginated)
GET    /alerts/:alertId           # Get alert by ID
PATCH  /alerts/:alertId/acknowledge  # Acknowledge alert
PATCH  /alerts/:alertId/resolve   # Resolve alert
GET    /alerts/stats/general      # Get alert statistics
```

#### System
```http
GET    /system/status             # Get system status
POST   /system/analyze-batch      # Trigger batch analysis
GET    /system/health             # Health check
```

### Example API Call

```bash
# Get wallet profile
curl -X GET http://localhost:5000/api/v1/wallets/0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb

# Analyze wallet
curl -X POST http://localhost:5000/api/v1/wallets/0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb/analyze

# Get alerts
curl -X GET http://localhost:5000/api/v1/alerts?severity=high&status=new
```

## 🧪 Testing

```bash
# Run backend tests
cd backend
npm test

# Run tests with coverage
npm test -- --coverage
```

## 🚀 Deployment

### Backend Deployment (Example with PM2)

```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start src/server.js --name blockchain-monitor

# View logs
pm2 logs blockchain-monitor

# Monitor
pm2 monit
```

### Frontend Deployment

```bash
# Build for production
npm run build

# Serve static files (use Nginx, Apache, or hosting service)
```

### Docker Deployment (Optional)

```dockerfile
# Example Dockerfile for backend
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 5000
CMD ["node", "src/server.js"]
```

## 📸 Screenshots

### Dashboard
![Dashboard showing system overview with transaction stats, wallet counts, and alert summaries]

### Wallet Analysis
![Wallet search page with risk score breakdown and transaction history]

### Alerts Management
![Alerts page showing filterable list of security alerts]

### Analytics
![Charts showing transaction volume, risk distribution, and trend analysis]

## 🔐 Security Features

- **Rate Limiting**: Prevents API abuse
- **Input Validation**: All inputs validated using express-validator
- **Error Handling**: Comprehensive error handling with logging
- **CORS**: Configurable cross-origin resource sharing
- **Helmet**: Security headers for Express
- **Duplicate Prevention**: Transaction deduplication at database level

## 🎯 Use Cases

1. **Compliance Monitoring**: Track transactions for AML/KYC compliance
2. **Fraud Detection**: Identify suspicious wallet behavior patterns
3. **Investigation Support**: Analyze wallet connections and transaction flows
4. **Risk Assessment**: Evaluate counterparty risk before transactions
5. **Real-time Alerts**: Get notified of high-risk activities instantly

## 📚 Project Structure

```
BTM_System/
├── backend/
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   ├── middleware/     # Express middleware
│   │   ├── utils/          # Utility functions
│   │   └── server.js       # Entry point
│   ├── __tests__/          # Test files
│   ├── logs/               # Application logs
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API services
│   │   ├── App.js          # Main app component
│   │   └── index.js        # Entry point
│   ├── package.json
│   └── .env.example
├── contracts/
│   └── BlacklistRegistry.sol
└── README.md
```

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 👨‍💻 Author

Your Name

## 🙏 Acknowledgments

- Chainalysis for inspiration
- Ethers.js team for excellent blockchain tools
- MongoDB for robust database solution
- Material-UI for beautiful React components

## 📞 Support

For support, email your-email@example.com or open an issue in the repository.

---

**Note**: This is a demonstration project. For production use, implement additional security measures, optimize database queries, and conduct thorough security audits.
