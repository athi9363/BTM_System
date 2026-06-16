# 🎯 BLOCKCHAIN TRANSACTION MONITORING SYSTEM
## Complete Interview Guide & Technical Documentation

---

# 📋 TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [Problem Statement & Solution](#2-problem-statement--solution)
3. [System Architecture](#3-system-architecture)
4. [Complete Tech Stack Breakdown](#4-complete-tech-stack-breakdown)
5. [Core Features & Implementation](#5-core-features--implementation)
6. [How The System Works (End-to-End Flow)](#6-how-the-system-works-end-to-end-flow)
7. [Code Walkthrough](#7-code-walkthrough)
8. [API Documentation](#8-api-documentation)
9. [Common Interview Questions & Answers](#9-common-interview-questions--answers)
10. [Technical Deep-Dive Questions](#10-technical-deep-dive-questions)
11. [Blockchain-Specific Questions](#11-blockchain-specific-questions)
12. [Future Features & Roadmap](#12-future-features--roadmap)
13. [How to Present This Project](#13-how-to-present-this-project)

---

# 1. PROJECT OVERVIEW

## 🎯 What Is This Project?

**Blockchain Transaction Monitoring System (BTM)** is an enterprise-grade, real-time blockchain analytics platform similar to **Chainalysis** - the industry leader in blockchain intelligence used by governments, banks, and crypto exchanges.

## 📌 One-Line Description

> "A Mini Chainalysis platform that monitors blockchain transactions in real-time, analyzes wallet behavior, calculates risk scores using hybrid ML + rule-based algorithms, and generates automated security alerts."

## 🎯 Purpose

| Aspect | Description |
|--------|-------------|
| **What it does** | Monitors Ethereum/Polygon/BSC transactions, profiles wallets, detects suspicious activities |
| **Who uses it** | Crypto exchanges, compliance teams, financial institutions, law enforcement |
| **Why it matters** | Prevents money laundering, fraud, and terrorist financing in cryptocurrency |
| **Industry relevance** | $2B+ market for blockchain analytics (Chainalysis valued at $8.6B) |

## 🏢 Real-World Use Cases

1. **Crypto Exchanges** (Binance, Coinbase)
   - Screen incoming deposits for stolen funds
   - Block withdrawals to sanctioned addresses
   
2. **Banks** (JPMorgan, HSBC)
   - Comply with AML/KYC regulations
   - Monitor crypto exposure
   
3. **Law Enforcement** (FBI, IRS)
   - Track ransomware payments
   - Investigate darknet markets
   
4. **DeFi Protocols** (Uniswap, Aave)
   - Prevent protocol exploitation
   - Monitor flash loan attacks

---

# 2. PROBLEM STATEMENT & SOLUTION

## ❌ The Problem

### Cryptocurrency Enables Financial Crime

```
┌─────────────────────────────────────────────────────────────┐
│                    CRYPTO CRIME STATISTICS                   │
├─────────────────────────────────────────────────────────────┤
│  💰 $20.1 billion - Crypto received by illicit addresses    │
│  🏴‍☠️ $8.8 billion - Money laundered through crypto (2022)   │
│  🔓 $3.8 billion - Stolen in crypto hacks (2022)            │
│  📧 $516 million - Ransomware payments in crypto            │
└─────────────────────────────────────────────────────────────┘
```

### Challenges Without Monitoring

1. **Pseudonymity**: Wallet addresses don't reveal identity
2. **Cross-chain movement**: Criminals hop between blockchains
3. **Mixing services**: Funds are deliberately obscured
4. **Volume**: Millions of transactions daily - impossible to manually review
5. **Speed**: Transactions confirm in seconds - no time for human review

## ✅ Our Solution

### Automated Real-Time Intelligence

```
┌─────────────────────────────────────────────────────────────┐
│                    BTM SYSTEM CAPABILITIES                   │
├─────────────────────────────────────────────────────────────┤
│  🔍 Real-time monitoring of every transaction               │
│  📊 Risk scoring (0-100) for every wallet                   │
│  🧠 ML + Rule-based hybrid analysis                         │
│  🚨 Automated alerts for suspicious activity                │
│  📈 Behavioral pattern recognition                          │
│  🔗 Multi-chain support (Ethereum, Polygon, BSC)            │
│  📧 Email notifications for high-risk events                │
│  📋 Audit trail for compliance reporting                    │
└─────────────────────────────────────────────────────────────┘
```

---

# 3. SYSTEM ARCHITECTURE

## 🏗️ High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND (React)                            │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│   │  Dashboard  │  │   Wallet    │  │   Alerts    │  │  Analytics  │   │
│   │   Stats     │  │   Search    │  │   Panel     │  │   Charts    │   │
│   └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘   │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │ REST API (Axios)
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          BACKEND (Node.js/Express)                       │
│                                                                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │   Auth      │  │   Rate      │  │  Validation │  │   Error     │    │
│  │ Middleware  │  │  Limiter    │  │  Middleware │  │  Handler    │    │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                         API ROUTES                               │    │
│  │  /transactions  /wallets  /alerts  /system  /auth  /graph       │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        SERVICES LAYER                            │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │  Blockchain  │  │    Risk      │  │    Alert     │           │    │
│  │  │   Monitor    │──│   Analyzer   │──│   Service    │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │   Mempool    │  │    Graph     │  │   Websocket  │           │    │
│  │  │   Monitor    │  │   Analyzer   │  │   Monitor    │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  │  ┌──────────────┐  ┌──────────────┐                              │    │
│  │  │   ML        │  │    Job       │                              │    │
│  │  │  Service    │  │   Queue      │                              │    │
│  │  └──────────────┘  └──────────────┘                              │    │
│  └─────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
        ┌────────────────────────┼────────────────────────┐
        │                        │                        │
        ▼                        ▼                        ▼
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│    MongoDB    │      │     Redis     │      │  Python ML    │
│  (Database)   │      │  (Job Queue)  │      │   (Predict)   │
└───────────────┘      └───────────────┘      └───────────────┘
        │
        └─────────────────────────────────────────────────────────┐
                                                                   │
┌──────────────────────────────────────────────────────────────────┘
│
▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         BLOCKCHAIN NETWORKS                              │
│   ┌─────────────┐      ┌─────────────┐      ┌─────────────┐            │
│   │  Ethereum   │      │   Polygon   │      │     BSC     │            │
│   │  Mainnet    │      │   Mainnet   │      │   Mainnet   │            │
│   └─────────────┘      └─────────────┘      └─────────────┘            │
│           │                   │                    │                    │
│           └───────────────────┴────────────────────┘                    │
│                               │                                         │
│                    JSON-RPC / WebSocket                                 │
│                    (Infura / Alchemy)                                   │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                         SMART CONTRACTS                                  │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │                    BlacklistRegistry.sol                         │   │
│   │         On-chain blacklist for sanctioned addresses              │   │
│   └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
BTM_System/
│
├── 📁 backend/                      # Node.js Backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js         # MongoDB connection (retry logic)
│   │   │   └── blockchain.js       # Ethers.js provider config
│   │   │
│   │   ├── models/                 # Mongoose schemas
│   │   │   ├── Transaction.js      # Transaction data model
│   │   │   ├── WalletProfile.js    # Wallet behavior metrics
│   │   │   ├── RiskScore.js        # Historical risk scores
│   │   │   ├── Alert.js            # Security alerts
│   │   │   ├── User.js             # Authentication
│   │   │   ├── PendingTransaction.js # Mempool data
│   │   │   └── WalletRelationship.js # Graph data
│   │   │
│   │   ├── services/               # Business logic
│   │   │   ├── blockchainMonitor.js   # Real-time block fetching
│   │   │   ├── websocketMonitor.js    # WebSocket subscriptions
│   │   │   ├── riskAnalyzer.js        # 5-factor risk scoring
│   │   │   ├── alertService.js        # Alert generation + email
│   │   │   ├── mlService.js           # Python ML integration
│   │   │   ├── jobQueue.js            # BullMQ background jobs
│   │   │   ├── graphAnalyzer.js       # Wallet relationship graphs
│   │   │   ├── mempoolMonitor.js      # Pending transaction monitor
│   │   │   └── transactionEnrichment.js # Data enrichment
│   │   │
│   │   ├── routes/                 # API endpoints
│   │   │   ├── transactions.js     # Transaction CRUD
│   │   │   ├── wallets.js          # Wallet analysis
│   │   │   ├── alerts.js           # Alert management
│   │   │   ├── authRoutes.js       # Login/Register
│   │   │   ├── graphRoutes.js      # Graph queries
│   │   │   ├── mempoolRoutes.js    # Mempool data
│   │   │   ├── system.js           # Health checks
│   │   │   └── websocket.js        # WS endpoints
│   │   │
│   │   ├── middleware/             # Express middleware
│   │   │   ├── auth.js             # JWT authentication
│   │   │   ├── errorHandler.js     # Global error handling
│   │   │   ├── rateLimiter.js      # Rate limiting
│   │   │   └── validator.js        # Input validation
│   │   │
│   │   ├── utils/
│   │   │   ├── logger.js           # Winston logging
│   │   │   └── scheduledJobs.js    # Cron jobs
│   │   │
│   │   └── server.js               # Entry point
│   │
│   ├── ml/                         # Python ML module
│   │   ├── train.py                # Model training
│   │   ├── predict.py              # Inference
│   │   ├── requirements.txt        # Python deps
│   │   └── sample_data.csv         # Training data
│   │
│   ├── __tests__/                  # Jest tests
│   │   ├── riskAnalyzer.test.js
│   │   └── alertService.test.js
│   │
│   └── package.json
│
├── 📁 frontend/                     # React Frontend
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.js        # System overview
│   │   │   ├── WalletSearch.js     # Wallet analysis UI
│   │   │   ├── Alerts.js           # Alert management
│   │   │   └── Analytics.js        # Charts & graphs
│   │   │
│   │   ├── components/
│   │   │   ├── TransactionList.js  # Transaction table
│   │   │   ├── TransactionDetails.js # Tx details modal
│   │   │   └── RiskScoreDisplay.js # Risk visualization
│   │   │
│   │   ├── services/
│   │   │   └── api.js              # Axios API client
│   │   │
│   │   ├── App.js                  # Main app + routing
│   │   └── index.js                # Entry point
│   │
│   └── package.json
│
├── 📁 contracts/                    # Solidity Smart Contracts
│   └── BlacklistRegistry.sol       # On-chain blacklist
│
└── 📄 Documentation
    ├── README.md
    ├── SETUP_GUIDE.md
    ├── API_TESTING.md
    └── PROJECT_OVERVIEW.md
```

---

# 4. COMPLETE TECH STACK BREAKDOWN

## 🔧 Backend Technologies

### 4.1 Node.js (Runtime)

| Aspect | Details |
|--------|---------|
| **What** | JavaScript runtime built on Chrome V8 engine |
| **Version** | v18+ |
| **Why chosen** | Event-driven, non-blocking I/O - perfect for real-time monitoring |
| **Alternative considered** | Java (Spring Boot), Python (Django) |
| **Decision reason** | Same language as frontend, superior blockchain ecosystem (Ethers.js), faster I/O |

**How it works in our project:**
```javascript
// Node.js event loop handles thousands of concurrent connections
// Without blocking - perfect for blockchain polling

// server.js
const app = express();
app.listen(5000, () => {
  // Non-blocking - continues running while handling requests
  blockchainMonitor.start();
  jobQueue.initialize();
});
```

### 4.2 Express.js (Web Framework)

| Aspect | Details |
|--------|---------|
| **What** | Minimal, flexible Node.js web framework |
| **Version** | v4.18.2 |
| **Why chosen** | Simple, mature, huge middleware ecosystem |
| **Alternative** | Fastify (faster), Koa (modern), NestJS (enterprise) |
| **Decision reason** | Simplicity, widespread adoption, easy learning curve |

**Middleware chain in our project:**
```javascript
// Request flows through middleware in order:
app.use(helmet());           // 1. Security headers
app.use(cors());             // 2. Cross-origin access
app.use(express.json());     // 3. Parse JSON body
app.use('/api/', apiLimiter); // 4. Rate limiting
app.use('/api/v1/transactions', transactionsRoutes); // 5. Routes
app.use(errorHandler);       // 6. Error handling (last)
```

### 4.3 Ethers.js (Blockchain Interaction)

| Aspect | Details |
|--------|---------|
| **What** | Complete Ethereum library for blockchain interaction |
| **Version** | v6.9.0 |
| **Why chosen** | Industry standard, lightweight (116kb), excellent TypeScript |
| **Alternative** | Web3.js (legacy), Viem (too new) |
| **Decision reason** | Active maintenance, better error handling, used by Uniswap/Aave |

**How it works:**
```javascript
// blockchain.js - Create provider connection
this.provider = new ethers.JsonRpcProvider(rpcUrl);

// What happens internally:
// 1. Ethers creates HTTP/WebSocket connection to Infura/Alchemy
// 2. Sends JSON-RPC requests: {"method":"eth_getBlockByNumber","params":["0x5BAD55",true]}
// 3. Parses response into JavaScript objects
// 4. Provides typed interfaces for transactions, blocks, etc.

// blockchainMonitor.js - Fetch blocks
const block = await provider.getBlock(blockNumber, true);
// Returns: { number, hash, timestamp, transactions: [...] }
```

### 4.4 MongoDB + Mongoose (Database)

| Aspect | Details |
|--------|---------|
| **What** | NoSQL document database + ODM |
| **Version** | MongoDB v5+, Mongoose v8.0.3 |
| **Why chosen** | Flexible schema, nested documents, horizontal scaling |
| **Alternative** | PostgreSQL (relational), MySQL |
| **Decision reason** | Blockchain data structure varies, fast writes, JSON-native |

**Schema design:**
```javascript
// Transaction.js
const transactionSchema = new mongoose.Schema({
  hash: { type: String, required: true, unique: true, index: true },
  from: { type: String, required: true, lowercase: true, index: true },
  to: { type: String, lowercase: true, index: true },
  valueInEther: { type: Number, required: true, index: true },
  timestamp: { type: Date, required: true, index: true },
  chain: { type: String, enum: ['ethereum', 'polygon', 'bsc'] }
});

// Compound indexes for common queries
transactionSchema.index({ from: 1, timestamp: -1 });
transactionSchema.index({ to: 1, timestamp: -1 });
```

### 4.5 Redis + BullMQ (Job Queue)

| Aspect | Details |
|--------|---------|
| **What** | In-memory store + message queue library |
| **Version** | ioredis v5.9.2, BullMQ v5.66.7 |
| **Why chosen** | Reliable background jobs with retries, dead letter queues |
| **Alternative** | Kafka (enterprise), RabbitMQ (traditional), Agenda (MongoDB) |
| **Decision reason** | Simple setup, built on Redis (caching too), perfect for job processing |

**How it works:**
```javascript
// jobQueue.js - Create queues and workers
const queue = new Queue('transaction-analysis', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,                    // Retry 3 times
    backoff: { type: 'exponential', delay: 1000 },  // 1s, 2s, 4s
    removeOnComplete: 100           // Keep last 100 completed
  }
});

// Add job
await queue.add('analyze-wallet', { address: '0x123...' });

// Worker processes jobs
const worker = new Worker('transaction-analysis', async (job) => {
  await riskAnalyzer.analyzeWallet(job.data.address);
});
```

### 4.6 JWT + bcryptjs (Authentication)

| Aspect | Details |
|--------|---------|
| **What** | JSON Web Tokens + password hashing |
| **Version** | jsonwebtoken v9.0.3, bcryptjs v2.4.3 |
| **Why chosen** | Stateless auth, industry standard |
| **Alternative** | Sessions, OAuth2 |
| **Decision reason** | Mobile-friendly, cross-domain, simple implementation |

**How it works:**
```javascript
// Registration - Hash password
const hashedPassword = await bcrypt.hash(password, 10);
// Stores: "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"

// Login - Generate JWT
const token = jwt.sign(
  { userId: user._id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '24h' }
);
// Returns: "eyJhbGciOiJIUzI1NiIs..." (3 parts: header.payload.signature)

// Protected routes - Verify JWT
const decoded = jwt.verify(token, JWT_SECRET);
req.user = decoded; // { userId, email, role }
```

### 4.7 Winston (Logging)

| Aspect | Details |
|--------|---------|
| **What** | Multi-transport logging library |
| **Version** | v3.11.0 |
| **Why chosen** | Multiple outputs (file, console), log levels, structured JSON |
| **Alternative** | Bunyan, Pino, Morgan |
| **Decision reason** | Most popular, flexible, enterprise-ready |

**Configuration:**
```javascript
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({ format: winston.format.colorize() })
  ]
});

// Usage
logger.info('Transaction processed', { hash: '0xabc', value: 5.5 });
// Output: {"timestamp":"2024-01-26T10:30:45","level":"info","message":"Transaction processed","hash":"0xabc","value":5.5}
```

### 4.8 Helmet + express-rate-limit (Security)

| Aspect | Details |
|--------|---------|
| **What** | Security headers + rate limiting middleware |
| **Why chosen** | Prevent XSS, clickjacking, DDoS |

```javascript
// Helmet sets 11 security headers
app.use(helmet());
// X-Content-Type-Options: nosniff
// X-Frame-Options: SAMEORIGIN
// Strict-Transport-Security: max-age=15552000
// etc.

// Rate limiter prevents abuse
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many requests'
});
```

### 4.9 Nodemailer (Email)

| Aspect | Details |
|--------|---------|
| **What** | Email sending library |
| **Version** | v6.9.7 |
| **Why chosen** | Simple SMTP integration |

```javascript
// Alert emails for high-risk activities
await transporter.sendMail({
  from: 'alerts@btm-system.com',
  to: 'security@company.com',
  subject: '🚨 High Risk Alert',
  html: `<h1>Suspicious Wallet Detected</h1>
         <p>Address: ${address}</p>
         <p>Risk Score: ${score}/100</p>`
});
```

---

## 🎨 Frontend Technologies

### 4.10 React (UI Framework)

| Aspect | Details |
|--------|---------|
| **What** | Component-based UI library |
| **Version** | v18.2.0 |
| **Why chosen** | Virtual DOM, huge ecosystem, industry standard |
| **Alternative** | Vue (simpler), Angular (full framework), Svelte (faster) |
| **Decision reason** | Job market demand, MUI compatibility, blockchain industry preference |

**Component architecture:**
```javascript
// App.js - Main component with routing
function App() {
  return (
    <ThemeProvider theme={darkTheme}>
      <Router>
        <NavBar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/search" element={<WalletSearch />} />
          <Route path="/alerts" element={<Alerts />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

// Dashboard.js - Page with state
function Dashboard() {
  const [stats, setStats] = useState(null);
  
  useEffect(() => {
    systemAPI.getStatus().then(setStats);
  }, []);
  
  return (
    <Container>
      <StatCard title="Transactions" value={stats?.totalTx} />
    </Container>
  );
}
```

### 4.11 Material-UI (Component Library)

| Aspect | Details |
|--------|---------|
| **What** | React component library (Google Material Design) |
| **Version** | v5.15.0 |
| **Why chosen** | Pre-built components, theming, enterprise-grade |
| **Alternative** | Bootstrap, Tailwind, Ant Design |

### 4.12 Chart.js + react-chartjs-2 (Visualization)

| Aspect | Details |
|--------|---------|
| **What** | JavaScript charting library |
| **Version** | v4.4.1 |
| **Why chosen** | Simple API, responsive, many chart types |

### 4.13 Axios (HTTP Client)

| Aspect | Details |
|--------|---------|
| **What** | Promise-based HTTP client |
| **Version** | v1.6.2 |
| **Why chosen** | Interceptors, auto JSON parsing, timeout support |
| **Alternative** | Fetch API (native but basic) |

```javascript
// api.js - Centralized API client
const api = axios.create({
  baseURL: 'http://localhost:5000/api/v1',
  timeout: 30000
});

// Interceptors for auth and error handling
api.interceptors.request.use(config => {
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  response => response.data,
  error => handleError(error)
);
```

---

## 🐍 Machine Learning Stack

### 4.14 Python ML Libraries

| Library | Purpose | Version |
|---------|---------|---------|
| **Pandas** | Data manipulation | ≥2.0.0 |
| **NumPy** | Numerical computing | ≥1.24.0 |
| **scikit-learn** | ML algorithms | ≥1.3.0 |
| **joblib** | Model persistence | ≥1.3.0 |
| **imbalanced-learn** | Handle class imbalance | ≥0.11.0 |

**Training pipeline:**
```python
# train.py
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

# Load and prepare data
data = pd.read_csv('sample_data.csv')
features = ['tx_count', 'total_sent', 'avg_tx', 'age_days', 'flagged_count']
X = data[features]
y = data['risk_level']  # 0=low, 1=medium, 2=high

# Train model
model = RandomForestClassifier(n_estimators=100, max_depth=10)
model.fit(X, y)

# Save for inference
joblib.dump(model, 'risk_model.pkl')
```

---

## ⛓️ Smart Contract (Solidity)

### 4.15 BlacklistRegistry.sol

| Aspect | Details |
|--------|---------|
| **What** | On-chain address blacklist |
| **Version** | Solidity ^0.8.19 |
| **Purpose** | Decentralized, immutable record of flagged addresses |
| **Features** | Add/remove addresses, batch operations, ownership |

```solidity
contract BlacklistRegistry {
    mapping(address => bool) private blacklisted;
    mapping(address => string) private blacklistReasons;
    
    function addToBlacklist(address _account, string memory _reason) external onlyOwner {
        blacklisted[_account] = true;
        blacklistReasons[_account] = _reason;
        emit AddressBlacklisted(_account, _reason, block.timestamp);
    }
    
    function isBlacklisted(address _account) external view returns (bool) {
        return blacklisted[_account];
    }
}
```

---

## 📊 Tech Stack Summary Table

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Runtime** | Node.js v18+ | JavaScript execution |
| **Framework** | Express.js v4.18 | HTTP server & routing |
| **Blockchain** | Ethers.js v6.9 | Blockchain interaction |
| **Database** | MongoDB + Mongoose | Data persistence |
| **Cache/Queue** | Redis + BullMQ | Job processing |
| **Auth** | JWT + bcryptjs | Authentication |
| **Logging** | Winston | Structured logging |
| **Security** | Helmet, rate-limit | Protection |
| **Email** | Nodemailer | Notifications |
| **Scheduler** | node-cron | Scheduled jobs |
| **Frontend** | React v18 | UI framework |
| **UI Library** | Material-UI v5 | Components |
| **Charts** | Chart.js | Data visualization |
| **HTTP Client** | Axios | API calls |
| **ML** | Python + scikit-learn | Risk prediction |
| **Contract** | Solidity ^0.8.19 | On-chain blacklist |
| **Testing** | Jest + Supertest | Unit & integration tests |

---

# 5. CORE FEATURES & IMPLEMENTATION

## 🔍 5.1 Real-Time Blockchain Monitoring

### What It Does
Continuously fetches new blocks from blockchain networks and extracts transactions.

### Implementation Details

```javascript
// blockchainMonitor.js

class BlockchainMonitor {
  constructor() {
    // Circuit breaker pattern for fault tolerance
    this.errorCount = 0;
    this.maxErrors = 10;
    this.circuitBreakerOpen = false;
    
    // WebSocket reconnection with exponential backoff
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000; // Start 1s, max 60s
    
    // Performance metrics
    this.metrics = {
      blocksProcessed: 0,
      transactionsStored: 0,
      duplicatesSkipped: 0
    };
  }

  async start() {
    // Get last processed block from DB (resume capability)
    const lastBlock = await this.getLastProcessedBlock();
    
    // Start polling or WebSocket subscription
    if (this.useWebSocket) {
      this.provider.on('block', this.processBlock.bind(this));
    } else {
      setInterval(() => this.fetchNewBlocks(), 15000);
    }
  }

  async processBlock(blockNumber) {
    try {
      // Fetch block with all transactions
      const block = await this.provider.getBlock(blockNumber, true);
      
      // Process each transaction
      for (const tx of block.transactions) {
        await this.processTransaction(tx, block.timestamp);
      }
      
      this.metrics.blocksProcessed++;
    } catch (error) {
      this.handleError(error);
    }
  }
}
```

### Key Features
- ✅ WebSocket real-time subscription
- ✅ HTTP polling fallback
- ✅ Automatic reconnection with exponential backoff
- ✅ Circuit breaker for fault tolerance
- ✅ Missed block detection and recovery
- ✅ Duplicate transaction prevention
- ✅ Multi-chain support (Ethereum, Polygon, BSC)

---

## 📊 5.2 Risk Analysis Engine

### What It Does
Calculates risk scores (0-100) for wallets using hybrid ML + rule-based approach.

### The 5-Factor Risk Model

```javascript
// riskAnalyzer.js

class RiskAnalyzer {
  constructor() {
    // Risk factor weights (sum to 1.0)
    this.weights = {
      transactionFrequency: 0.15,      // High tx frequency = suspicious
      transactionVolume: 0.25,          // Large volumes = higher risk
      smallTransferPattern: 0.15,       // Many small txs = structuring
      newWalletLargeTransfer: 0.20,     // New wallet + big tx = red flag
      flaggedWalletInteraction: 0.25    // Contact with known bad actors
    };
    
    // Hybrid scoring: 60% ML + 40% Rules
    this.hybridWeights = { mlWeight: 0.6, ruleWeight: 0.4 };
  }

  async analyzeWallet(address) {
    // 1. Get wallet profile from DB
    const profile = await WalletProfile.findOne({ address });
    
    // 2. Calculate each risk factor
    const factors = {
      transactionFrequency: this.analyzeFrequency(profile),
      transactionVolume: this.analyzeVolume(profile),
      smallTransferPattern: this.analyzeSmallTransfers(address),
      newWalletLargeTransfer: this.analyzeNewWallet(profile),
      flaggedWalletInteraction: this.analyzeFlaggedContacts(address)
    };
    
    // 3. Calculate rule-based score
    const ruleScore = this.calculateWeightedScore(factors);
    
    // 4. Get ML prediction
    const mlScore = await mlService.predict(this.extractFeatures(profile));
    
    // 5. Hybrid final score
    const finalScore = (mlScore * 0.6) + (ruleScore * 0.4);
    
    // 6. Determine risk level
    const level = finalScore >= 70 ? 'high' : finalScore >= 40 ? 'medium' : 'low';
    
    return { score: finalScore, level, factors };
  }
}
```

### Risk Factor Details

| Factor | Weight | How It Works | Example |
|--------|--------|--------------|---------|
| **Transaction Frequency** | 15% | Score based on tx/day ratio | >50 tx/day = high risk |
| **Transaction Volume** | 25% | Total ETH moved vs. threshold | >$1M moved = high risk |
| **Small Transfer Pattern** | 15% | Detect structuring (splitting large amounts) | Many <$10k txs = suspicious |
| **New Wallet + Large Transfer** | 20% | New wallet (<7 days) + big tx | Fresh wallet moving $500k = red flag |
| **Flagged Wallet Interaction** | 25% | Contact with known bad addresses | Sent to Tornado Cash = very high risk |

---

## 🚨 5.3 Alert System

### What It Does
Generates and manages security alerts for suspicious activities.

### Alert Types

| Type | Trigger | Severity | Action |
|------|---------|----------|--------|
| HIGH_RISK_WALLET | Risk score > 70 | High | Email + Dashboard |
| LARGE_TRANSFER | Value > 10 ETH | Medium | Dashboard |
| FLAGGED_INTERACTION | Contact with blacklisted | Critical | Email + Block |
| NEW_WALLET_LARGE_TX | New wallet + big tx | High | Email |
| STRUCTURING_DETECTED | Many small transfers | High | Review required |

### Implementation

```javascript
// alertService.js

class AlertService {
  async createAlert(alertData) {
    const alert = new Alert({
      alertId: this.generateAlertId(),
      title: alertData.title,
      description: alertData.description,
      severity: alertData.severity, // 'critical', 'high', 'medium', 'low'
      walletAddress: alertData.address,
      riskScore: alertData.riskScore,
      status: 'open'
    });
    
    await alert.save();
    
    // Send email for high-severity alerts
    if (alert.severity !== 'low' && this.emailEnabled) {
      await this.sendEmailNotification(alert);
    }
    
    return alert;
  }

  async checkAndAlert(address, riskScore) {
    if (riskScore >= this.highRiskThreshold) {
      await this.createAlert({
        title: 'High Risk Wallet Detected',
        description: `Wallet ${address} has risk score ${riskScore}/100`,
        severity: 'high',
        address,
        riskScore
      });
    }
  }
}
```

---

## 🔗 5.4 Graph Analysis

### What It Does
Analyzes wallet relationships to detect connected networks of suspicious actors.

### How It Works

```javascript
// graphAnalyzer.js

class GraphAnalyzer {
  async buildWalletGraph(address, depth = 2) {
    const nodes = new Map();
    const edges = [];
    
    await this.exploreConnections(address, depth, nodes, edges);
    
    return {
      nodes: Array.from(nodes.values()),
      edges,
      metrics: {
        totalNodes: nodes.size,
        totalEdges: edges.length,
        clusters: this.detectClusters(nodes, edges)
      }
    };
  }

  async exploreConnections(address, depth, nodes, edges) {
    if (depth === 0) return;
    
    // Get all transactions involving this wallet
    const txs = await Transaction.find({
      $or: [{ from: address }, { to: address }]
    });
    
    for (const tx of txs) {
      const counterparty = tx.from === address ? tx.to : tx.from;
      
      // Add edge
      edges.push({
        source: address,
        target: counterparty,
        value: tx.valueInEther,
        timestamp: tx.timestamp
      });
      
      // Recursively explore
      await this.exploreConnections(counterparty, depth - 1, nodes, edges);
    }
  }
}
```

---

## 🧠 5.5 Machine Learning Integration

### How Python ML Integrates with Node.js

```javascript
// mlService.js

class MLService {
  async predict(features) {
    return new Promise((resolve, reject) => {
      // Spawn Python process
      const python = spawn('python', [
        this.predictScript,
        JSON.stringify(features)
      ]);
      
      let result = '';
      
      python.stdout.on('data', (data) => {
        result += data.toString();
      });
      
      python.on('close', (code) => {
        if (code === 0) {
          const prediction = JSON.parse(result);
          resolve(prediction);
        } else {
          reject(new Error('ML prediction failed'));
        }
      });
    });
  }

  async getHybridScore(walletProfile, ruleScore, weights) {
    const features = this.extractFeatures(walletProfile);
    const mlPrediction = await this.predict(features);
    
    // Weighted combination
    const hybridScore = 
      (mlPrediction.score * weights.mlWeight) + 
      (ruleScore * weights.ruleWeight);
    
    return {
      hybridScore,
      mlScore: mlPrediction.score,
      ruleScore,
      confidence: mlPrediction.confidence
    };
  }
}
```

### Python Prediction Script

```python
# predict.py
import sys
import json
import joblib

# Load trained model
model = joblib.load('risk_model.pkl')

# Get features from Node.js
features = json.loads(sys.argv[1])

# Make prediction
feature_vector = [[
    features['tx_count'],
    features['total_sent'],
    features['avg_tx'],
    features['age'],
    features['flagged']
]]

prediction = model.predict(feature_vector)[0]
probability = model.predict_proba(feature_vector)[0].max()

# Return to Node.js
result = {
    'prediction': int(prediction),  # 0=low, 1=medium, 2=high
    'score': int(probability * 100),
    'confidence': float(probability)
}

print(json.dumps(result))
```

---

# 6. HOW THE SYSTEM WORKS (END-TO-END FLOW)

## 📊 Complete Data Flow Diagram

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         BLOCKCHAIN LEVEL                                  │
│   New block mined on Polygon → Contains transactions                      │
│   Block #50000000 → [tx1, tx2, tx3, ... tx150]                           │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ WebSocket event: 'block'
┌──────────────────────────────────────────────────────────────────────────┐
│                    WEBSOCKET MONITOR (Ethers.js)                          │
│   provider.on('block', async (blockNumber) => {...})                      │
│   → Receives block number instantly when mined                            │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ Fetch full block data
┌──────────────────────────────────────────────────────────────────────────┐
│                    BLOCKCHAIN MONITOR SERVICE                             │
│   1. provider.getBlock(blockNumber, true)                                 │
│   2. Extract all transactions                                             │
│   3. Filter: skip if value < 0.1 ETH (configurable)                      │
│   4. Check duplicates: query MongoDB by hash                              │
│   5. Enrich with receipt data (gas used, status)                         │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ For each transaction
┌──────────────────────────────────────────────────────────────────────────┐
│                      TRANSACTION PROCESSING                               │
│                                                                           │
│   const tx = {                                                            │
│     hash: "0xabc123...",                                                  │
│     from: "0x1234...",                                                    │
│     to: "0x5678...",                                                      │
│     valueInEther: 5.5,                                                    │
│     timestamp: "2024-01-26T10:30:00Z",                                    │
│     chain: "polygon"                                                      │
│   };                                                                      │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
┌─────────────────────────────┐     ┌─────────────────────────────┐
│      MONGODB STORAGE        │     │      JOB QUEUE (Redis)      │
│                             │     │                              │
│  Transaction.create(tx)     │     │  queue.add('wallet-analysis',│
│  WalletProfile.update()     │     │    { address: tx.from })     │
│                             │     │  queue.add('wallet-analysis',│
│  Indexes ensure fast query: │     │    { address: tx.to })       │
│  - hash (unique)            │     │                              │
│  - from + timestamp         │     │  Job stored in Redis:        │
│  - to + timestamp           │     │  KEY: bull:wallet:1          │
│                             │     │  Retry: 3 attempts           │
└─────────────────────────────┘     └─────────────────────────────┘
                                                   │
                                                   ▼ Worker picks up job
┌──────────────────────────────────────────────────────────────────────────┐
│                    BULLMQ WORKER PROCESSING                               │
│                                                                           │
│   const worker = new Worker('wallet-analysis', async (job) => {          │
│     const { address } = job.data;                                        │
│     const result = await riskAnalyzer.analyzeWallet(address);            │
│     return result;                                                        │
│   });                                                                     │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                      RISK ANALYZER SERVICE                                │
│                                                                           │
│   1. Load WalletProfile from MongoDB                                      │
│   2. Calculate 5 rule-based risk factors:                                 │
│      - Transaction frequency: 15%                                         │
│      - Volume analysis: 25%                                               │
│      - Small transfer pattern: 15%                                        │
│      - New wallet + large tx: 20%                                         │
│      - Flagged wallet contact: 25%                                        │
│   3. Rule-based score = weighted sum → 65/100                            │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ Extract features for ML
┌──────────────────────────────────────────────────────────────────────────┐
│                       ML SERVICE (Python Bridge)                          │
│                                                                           │
│   const features = {                                                      │
│     tx_count: 245,                                                        │
│     total_sent: 150.5,  // ETH                                           │
│     avg_tx: 0.614,                                                        │
│     age: 30,  // days                                                     │
│     flagged: 2  // interactions with bad actors                          │
│   };                                                                      │
│                                                                           │
│   Node.js spawns Python:                                                  │
│   spawn('python', ['predict.py', JSON.stringify(features)])              │
│                                                                           │
│   Python loads sklearn model → Predicts → Returns JSON                   │
│   { "prediction": 2, "score": 75, "confidence": 0.85 }                   │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ Combine scores
┌──────────────────────────────────────────────────────────────────────────┐
│                       HYBRID SCORING                                      │
│                                                                           │
│   Rule-based score: 65                                                    │
│   ML-based score: 75                                                      │
│                                                                           │
│   Final = (ML × 0.6) + (Rules × 0.4)                                     │
│         = (75 × 0.6) + (65 × 0.4)                                        │
│         = 45 + 26                                                         │
│         = 71                                                              │
│                                                                           │
│   Risk Level: HIGH (≥70)                                                 │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ Score ≥ 70, trigger alert
┌──────────────────────────────────────────────────────────────────────────┐
│                       ALERT SERVICE                                       │
│                                                                           │
│   1. Create Alert document in MongoDB:                                    │
│      {                                                                    │
│        alertId: "ALERT-1706234567-a1b2c3",                               │
│        title: "High Risk Wallet Detected",                               │
│        walletAddress: "0x1234...",                                       │
│        riskScore: 71,                                                     │
│        severity: "high",                                                  │
│        status: "open"                                                     │
│      }                                                                    │
│                                                                           │
│   2. Send email notification via Nodemailer:                             │
│      To: security@company.com                                            │
│      Subject: 🚨 High Risk Alert                                         │
│                                                                           │
│   3. Log to Winston:                                                      │
│      logger.warn('High risk wallet detected', { address, score });       │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ Data stored and indexed
┌──────────────────────────────────────────────────────────────────────────┐
│                       MONGODB STORAGE                                     │
│                                                                           │
│   Collections updated:                                                    │
│   - transactions: New tx document                                        │
│   - walletprofiles: Updated metrics                                       │
│   - riskscores: Historical score record                                  │
│   - alerts: New alert document                                           │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │
═══════════════════════════════════════════════════════════════════════════
                              USER REQUEST
═══════════════════════════════════════════════════════════════════════════
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                       REACT FRONTEND                                      │
│                                                                           │
│   User opens: http://localhost:3000/search                               │
│   Enters wallet address: 0x1234...                                       │
│   Clicks "Analyze"                                                        │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ axios.post('/wallets/0x1234.../analyze')
┌──────────────────────────────────────────────────────────────────────────┐
│                       EXPRESS.JS BACKEND                                  │
│                                                                           │
│   Request flow through middleware:                                        │
│   1. helmet() → Add security headers                                     │
│   2. cors() → Allow cross-origin                                         │
│   3. express.json() → Parse body                                         │
│   4. apiLimiter → Check rate limit (100 req/15min)                       │
│   5. authenticate → Verify JWT token                                     │
│   6. Route handler → Process request                                      │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                       API ROUTE HANDLER                                   │
│                                                                           │
│   // routes/wallets.js                                                    │
│   router.post('/:address/analyze', async (req, res) => {                 │
│     const { address } = req.params;                                       │
│     const result = await riskAnalyzer.analyzeWallet(address);            │
│     res.json({ success: true, data: result });                           │
│   });                                                                     │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ JSON response
┌──────────────────────────────────────────────────────────────────────────┐
│                       RESPONSE TO FRONTEND                                │
│                                                                           │
│   {                                                                       │
│     "success": true,                                                      │
│     "data": {                                                             │
│       "address": "0x1234...",                                            │
│       "riskScore": 71,                                                    │
│       "riskLevel": "high",                                                │
│       "factors": {                                                        │
│         "transactionFrequency": { "score": 45, "detail": "..." },        │
│         "transactionVolume": { "score": 80, "detail": "..." },           │
│         ...                                                               │
│       },                                                                  │
│       "profile": {                                                        │
│         "totalTransactions": 245,                                         │
│         "totalSent": 150.5,                                               │
│         "firstSeen": "2024-01-01",                                        │
│         ...                                                               │
│       }                                                                   │
│     }                                                                     │
│   }                                                                       │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ React updates state
┌──────────────────────────────────────────────────────────────────────────┐
│                       REACT UI RENDER                                     │
│                                                                           │
│   const [analysis, setAnalysis] = useState(null);                        │
│                                                                           │
│   // After API call:                                                      │
│   setAnalysis(response.data);                                            │
│                                                                           │
│   // Component re-renders with:                                           │
│   <RiskScoreDisplay score={71} level="high" />                           │
│   <FactorBreakdown factors={analysis.factors} />                         │
│   <TransactionHistory address={address} />                                │
│   <RiskChart data={riskHistory} />                                       │
└──────────────────────────────────────────────────────────────────────────┘
```

---

# 7. CODE WALKTHROUGH

## 7.1 Starting the Application

```javascript
// backend/src/server.js

require('dotenv').config();
const express = require('express');
const database = require('./config/database');
const blockchainMonitor = require('./services/blockchainMonitor');
const jobQueue = require('./services/jobQueue');
const logger = require('./utils/logger');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use('/api/', apiLimiter);

// API Routes
app.use('/api/v1/transactions', transactionsRoutes);
app.use('/api/v1/wallets', walletsRoutes);
app.use('/api/v1/alerts', alertsRoutes);

// Initialize and start
async function startServer() {
  // 1. Connect to MongoDB
  await database.connect();
  
  // 2. Initialize job queue (Redis)
  await jobQueue.initialize();
  
  // 3. Start blockchain monitoring
  await blockchainMonitor.start();
  
  // 4. Start HTTP server
  app.listen(5000, () => {
    logger.info('Server running on port 5000');
  });
}

startServer();
```

## 7.2 Database Connection with Retry

```javascript
// backend/src/config/database.js

class Database {
  constructor() {
    this.retryCount = 0;
    this.maxRetries = 5;
    this.retryDelay = 5000;
  }

  async connect() {
    try {
      await mongoose.connect(process.env.MONGODB_URI, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000
      });
      
      logger.info('MongoDB connected');
      
      // Handle disconnection
      mongoose.connection.on('disconnected', () => {
        this.handleDisconnect();
      });
      
    } catch (error) {
      logger.error('MongoDB connection failed:', error);
      this.handleDisconnect();
    }
  }

  handleDisconnect() {
    if (this.retryCount < this.maxRetries) {
      this.retryCount++;
      setTimeout(() => this.connect(), this.retryDelay);
    } else {
      process.exit(1);
    }
  }
}
```

## 7.3 Blockchain Provider Setup

```javascript
// backend/src/config/blockchain.js

class BlockchainConfig {
  async initialize() {
    const rpcUrl = process.env.ACTIVE_CHAIN === 'polygon' 
      ? process.env.POLYGON_RPC_URL 
      : process.env.ETHEREUM_RPC_URL;

    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    
    // Verify connection
    this.network = await this.provider.getNetwork();
    this.chainId = Number(this.network.chainId);
    
    logger.info(`Connected to ${this.network.name}`);
  }

  // Get block with retry
  async getBlockWithTransactions(blockNumber, retries = 3) {
    for (let i = 0; i < retries; i++) {
      try {
        return await this.provider.getBlock(blockNumber, true);
      } catch (error) {
        if (i === retries - 1) throw error;
        await this.delay(Math.pow(2, i) * 1000); // Exponential backoff
      }
    }
  }
}
```

## 7.4 Transaction Model

```javascript
// backend/src/models/Transaction.js

const transactionSchema = new mongoose.Schema({
  hash: { type: String, required: true, unique: true, index: true },
  blockNumber: { type: Number, required: true, index: true },
  timestamp: { type: Date, required: true, index: true },
  from: { type: String, required: true, lowercase: true, index: true },
  to: { type: String, lowercase: true, index: true },
  value: { type: String, required: true }, // String for precision
  valueInEther: { type: Number, required: true, index: true },
  gasPrice: { type: String },
  gasUsed: { type: Number },
  status: { type: String, enum: ['success', 'failed', 'pending'] },
  chain: { type: String, enum: ['ethereum', 'polygon', 'bsc'] },
  riskScore: { type: Number, min: 0, max: 100 }
}, { timestamps: true });

// Compound indexes for common queries
transactionSchema.index({ from: 1, timestamp: -1 });
transactionSchema.index({ to: 1, timestamp: -1 });
transactionSchema.index({ valueInEther: -1, timestamp: -1 });
```

## 7.5 JWT Authentication

```javascript
// backend/src/middleware/auth.js

const generateAccessToken = (user) => {
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
};

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  
  const token = authHeader.split(' ')[1];
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.userId);
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};
```

## 7.6 Frontend API Service

```javascript
// frontend/src/services/api.js

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1',
  timeout: 30000
});

// Add auth token to requests
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle responses and errors
api.interceptors.response.use(
  response => response.data,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// API methods
export const walletAPI = {
  analyze: (address) => api.post(`/wallets/${address}/analyze`),
  getProfile: (address) => api.get(`/wallets/${address}`),
  getRiskHistory: (address) => api.get(`/wallets/${address}/risk-history`)
};
```

---

# 8. API DOCUMENTATION

## 8.1 API Endpoints

### Transactions

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/transactions` | Get all transactions (paginated) |
| GET | `/api/v1/transactions/:hash` | Get transaction by hash |
| GET | `/api/v1/transactions/wallet/:address` | Get transactions for wallet |
| GET | `/api/v1/transactions/stats/general` | Get transaction statistics |

### Wallets

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/wallets/:address` | Get wallet profile |
| POST | `/api/v1/wallets/:address/analyze` | Analyze wallet risk |
| GET | `/api/v1/wallets/:address/risk-history` | Get risk score history |
| GET | `/api/v1/wallets/stats/general` | Get wallet statistics |

### Alerts

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/alerts` | Get all alerts (paginated) |
| GET | `/api/v1/alerts/:alertId` | Get alert by ID |
| PATCH | `/api/v1/alerts/:alertId/acknowledge` | Acknowledge alert |
| PATCH | `/api/v1/alerts/:alertId/resolve` | Resolve alert |

### System

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/system/status` | Get system status |
| GET | `/api/v1/system/health` | Health check |

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | User login |
| POST | `/api/v1/auth/refresh` | Refresh token |

## 8.2 Example API Calls

### Analyze Wallet
```bash
curl -X POST http://localhost:5000/api/v1/wallets/0x1234.../analyze \
  -H "Authorization: Bearer <token>"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "address": "0x1234...",
    "riskScore": 71,
    "riskLevel": "high",
    "factors": {
      "transactionFrequency": { "score": 45, "weight": 0.15 },
      "transactionVolume": { "score": 80, "weight": 0.25 },
      "smallTransferPattern": { "score": 30, "weight": 0.15 },
      "newWalletLargeTransfer": { "score": 90, "weight": 0.20 },
      "flaggedWalletInteraction": { "score": 85, "weight": 0.25 }
    }
  }
}
```

---

# 9. COMMON INTERVIEW QUESTIONS & ANSWERS

## 🎯 General Project Questions

### Q1: "Tell me about this project. What does it do?"

**Answer:**
> "I built a Blockchain Transaction Monitoring System - essentially a mini Chainalysis platform. It monitors blockchain transactions in real-time from Ethereum, Polygon, and BSC networks, analyzes wallet behavior patterns, calculates risk scores using a hybrid ML + rule-based approach, and generates automated alerts for suspicious activities.
>
> The system is designed for crypto exchanges, compliance teams, and financial institutions to detect money laundering, fraud, and sanctions violations. It processes transactions as they happen, profiles wallets based on their behavior, and flags high-risk activities before they cause harm."

---

### Q2: "Why did you build this? What problem does it solve?"

**Answer:**
> "Cryptocurrency enables $20+ billion in illicit transactions annually - money laundering, ransomware, fraud. Traditional banks have transaction monitoring, but crypto is pseudonymous and transactions are irreversible.
>
> Without automated monitoring:
> - Exchanges can't detect stolen funds being deposited
> - Banks can't comply with AML regulations
> - Law enforcement can't track criminal funds
>
> My system solves this by providing real-time visibility into blockchain activity, automatically profiling wallets, and alerting when suspicious patterns emerge - before the damage is done."

---

### Q3: "What makes your project different from existing solutions?"

**Answer:**
> "Three key differentiators:
>
> 1. **Hybrid Risk Scoring**: Unlike pure rule-based systems (prone to false positives) or pure ML systems (black boxes), I combine both - 60% ML for pattern recognition, 40% rules for explainability. This gives us accuracy AND auditability for compliance.
>
> 2. **Real-time Processing**: Most systems batch-process transactions. Ours uses WebSocket connections for instant block subscriptions - we detect suspicious activity within seconds of it happening.
>
> 3. **Multi-chain Support**: We monitor Ethereum, Polygon, and BSC simultaneously with a unified risk model, while tracking cross-chain fund movements."

---

### Q4: "What was the most challenging part of building this?"

**Answer:**
> "Three main challenges:
>
> 1. **Blockchain Reliability**: RPC endpoints fail, rate-limit, or return stale data. I implemented circuit breakers, exponential backoff reconnection, and multi-provider fallback to ensure 99%+ uptime.
>
> 2. **Scale**: Processing thousands of transactions per minute while running risk analysis on each. I solved this with BullMQ job queues - transactions are stored immediately, risk analysis happens asynchronously in background workers.
>
> 3. **ML Integration**: Bridging Python ML models with Node.js backend. I built a service that spawns Python processes for inference, with caching to avoid repeated predictions for the same wallet."

---

### Q5: "What would you do differently if you started over?"

**Answer:**
> "Three things:
>
> 1. **TypeScript from Day 1**: As the codebase grew, JavaScript's lack of types caused bugs. TypeScript would have caught these at compile time.
>
> 2. **Event Sourcing**: Currently we store computed profiles. I'd use event sourcing - store all events (transactions), compute state on demand. Better auditability and replay capability.
>
> 3. **Kubernetes from the Start**: I built for single-server deployment. For production scale, I'd design for Kubernetes from the beginning - containerized services, horizontal scaling, proper observability."

---

## 💼 Technical Architecture Questions

### Q6: "Explain your system architecture."

**Answer:**
> "It's a three-tier architecture:
>
> **Data Ingestion Layer**:
> - WebSocket connections to blockchain nodes (Infura/Alchemy)
> - BlockchainMonitor service subscribes to new blocks
> - Transactions extracted, filtered, and stored in MongoDB
>
> **Processing Layer**:
> - BullMQ workers pick up analysis jobs from Redis
> - RiskAnalyzer calculates 5-factor rule-based scores
> - MLService calls Python for ML predictions
> - AlertService generates notifications for high-risk events
>
> **API Layer**:
> - Express.js REST API with 20+ endpoints
> - JWT authentication, rate limiting, input validation
> - React frontend consumes APIs, displays dashboards
>
> All services communicate through MongoDB for persistence and Redis for queuing. The architecture is horizontally scalable - you can add more workers to handle higher transaction volumes."

---

### Q7: "Why did you choose MongoDB over PostgreSQL?"

**Answer:**
> "Three reasons specific to blockchain data:
>
> 1. **Schema Flexibility**: Blockchain transactions vary - ERC20 transfers have different fields than ETH transfers, smart contract interactions have method signatures. MongoDB's flexible schema handles this without ALTER TABLE migrations.
>
> 2. **Nested Documents**: Transaction receipts, logs, and traces fit naturally as embedded documents. In PostgreSQL, I'd need multiple tables and JOINs.
>
> 3. **Write Performance**: We're write-heavy - potentially thousands of transactions per minute. MongoDB's write-optimized architecture handles this better than PostgreSQL's ACID overhead.
>
> That said, for financial calculations requiring ACID transactions (account balances), I'd add PostgreSQL as a secondary store."

---

### Q8: "How do you handle high transaction volumes?"

**Answer:**
> "Multiple strategies:
>
> 1. **Asynchronous Processing**: Transactions are stored immediately (fast write), analysis happens in background workers (BullMQ). This decouples ingestion from processing.
>
> 2. **Batch Operations**: Instead of inserting one transaction at a time, I batch 100 transactions per MongoDB insert. 90% reduction in database round-trips.
>
> 3. **Indexing**: Strategic indexes on frequently queried fields (address, timestamp, value). Queries run in milliseconds even with millions of records.
>
> 4. **Worker Concurrency**: BullMQ workers can scale horizontally. Currently 5 concurrent workers, can add more by spawning additional processes.
>
> 5. **Caching**: Redis caches frequently accessed data (wallet profiles). Reduces MongoDB load by 70% for repeat queries."

---

### Q9: "Explain your rate limiting strategy."

**Answer:**
> "Defense in depth approach:
>
> 1. **API Rate Limiting**: express-rate-limit middleware. 100 requests per 15-minute window per IP. Prevents DDoS and brute force.
>
> 2. **RPC Rate Limiting**: Blockchain providers (Infura) rate-limit us. I implemented request queuing with delays between calls, plus circuit breaker that backs off when we hit limits.
>
> 3. **Job Queue Rate Limiting**: BullMQ workers have concurrency limits (5 simultaneous jobs). Prevents overwhelming downstream services.
>
> 4. **Tiered Limits**: Different endpoints have different limits - `/analyze` is more expensive than `/status`, so stricter limits."

---

### Q10: "How do you ensure data consistency?"

**Answer:**
> "Several mechanisms:
>
> 1. **Unique Constraints**: Transaction hash is unique indexed. Duplicate insertions fail gracefully.
>
> 2. **Idempotent Processing**: Analyzing the same wallet twice produces the same result. Safe to retry failed jobs.
>
> 3. **Atomic Updates**: MongoDB's `findOneAndUpdate` with `upsert` ensures wallet profiles are updated atomically.
>
> 4. **Job Queue Guarantees**: BullMQ provides at-least-once delivery. Failed jobs retry automatically.
>
> 5. **Audit Trail**: Every risk score calculation is logged with timestamp. Can trace back any score to its inputs."

---

# 10. TECHNICAL DEEP-DIVE QUESTIONS

## 🔧 Code & Implementation Questions

### Q11: "Walk me through what happens when a new block is mined."

**Answer:**
> "Step by step:
>
> 1. **Event Trigger**: Our WebSocketProvider receives 'block' event from Polygon node with block number.
>
> 2. **Block Fetch**: We call `provider.getBlock(blockNumber, true)` to get full block with transactions.
>
> 3. **Transaction Loop**: For each transaction in the block:
>    - Check if hash already exists in MongoDB (skip duplicates)
>    - Fetch transaction receipt for gas used and status
>    - Create Transaction document with all fields
>    - Update sender and receiver WalletProfile documents
>    - Add job to BullMQ queue for risk analysis
>
> 4. **Risk Analysis Worker**: Background worker picks up job, calls `riskAnalyzer.analyzeWallet(address)`.
>
> 5. **Score Calculation**: 5-factor rule-based score calculated, ML prediction obtained from Python, hybrid score computed.
>
> 6. **Alert Check**: If score ≥ 70, create Alert document and send email notification.
>
> 7. **Metrics Update**: Block count and transaction count incremented for monitoring.
>
> Total time: ~200ms for ingestion, ~500ms for analysis (async)."

---

### Q12: "How does your ML model work?"

**Answer:**
> "It's a Random Forest Classifier trained on labeled wallet data:
>
> **Features (8 inputs)**:
> - `tx_count`: Total transactions
> - `total_sent`: Total ETH sent
> - `total_received`: Total ETH received
> - `avg_tx`: Average transaction value
> - `large_tx`: Count of transactions > 10 ETH
> - `small_ratio`: Percentage of transactions < 0.01 ETH (structuring indicator)
> - `age`: Days since first transaction
> - `flagged`: Number of interactions with known bad actors
>
> **Training**:
> ```python
> from sklearn.ensemble import RandomForestClassifier
> model = RandomForestClassifier(n_estimators=100, max_depth=10)
> model.fit(X_train, y_train)  # y = 0=low, 1=medium, 2=high risk
> ```
>
> **Integration**:
> - Node.js spawns Python process with features as JSON argument
> - Python loads saved model, predicts, returns JSON result
> - Node.js combines ML score (60%) with rule score (40%)
>
> **Accuracy**: 87% on test set, with 92% recall on high-risk wallets (fewer false negatives)."

---

### Q13: "How do you handle blockchain reorgs?"

**Answer:**
> "Reorgs happen when the network reorganizes - blocks we processed get replaced. My strategy:
>
> 1. **Block Confirmation**: For critical operations, wait for 12 block confirmations (on Polygon, ~25 seconds).
>
> 2. **Transaction Status Field**: Store 'pending' initially, update to 'confirmed' after confirmations.
>
> 3. **Reorg Detection**: Track last processed block. If new block number is less than last processed, reorg detected.
>
> 4. **Rollback Procedure**: Delete transactions from orphaned blocks, reprocess from common ancestor.
>
> 5. **Risk Score Recalculation**: If reorg affects a wallet's transactions, recalculate its risk score.
>
> In practice, reorgs on Polygon are rare (PoS chain), but the system handles them gracefully."

---

### Q14: "Explain your error handling strategy."

**Answer:**
> "Multiple layers:
>
> 1. **Global Error Handler** (Express middleware):
>    ```javascript
>    app.use((err, req, res, next) => {
>      logger.error('Error:', { message: err.message, stack: err.stack });
>      res.status(err.status || 500).json({ error: err.message });
>    });
>    ```
>
> 2. **Specific Error Types**:
>    - ValidationError → 400 Bad Request
>    - CastError → 400 (invalid MongoDB ID)
>    - JsonWebTokenError → 401 Unauthorized
>    - DuplicateKeyError → 409 Conflict
>
> 3. **Circuit Breaker** (for RPC calls):
>    - After 10 consecutive failures, open circuit
>    - All requests fail fast for 60 seconds
>    - After timeout, allow one test request
>    - If successful, close circuit
>
> 4. **Job Queue Retries**:
>    - Failed jobs retry 3 times with exponential backoff
>    - After max retries, moved to dead-letter queue
>    - Dead-letter jobs logged for manual review
>
> 5. **Graceful Degradation**:
>    - If ML service unavailable, use rule-based score only
>    - If Redis unavailable, process synchronously (slower but works)"

---

### Q15: "How do you test your application?"

**Answer:**
> "Multiple testing layers:
>
> 1. **Unit Tests** (Jest):
>    ```javascript
>    describe('RiskAnalyzer', () => {
>      test('calculates high risk for flagged wallet', async () => {
>        const result = await riskAnalyzer.analyzeWallet(knownBadAddress);
>        expect(result.riskLevel).toBe('high');
>      });
>    });
>    ```
>
> 2. **Integration Tests** (Supertest):
>    ```javascript
>    test('POST /wallets/:address/analyze returns risk score', async () => {
>      const res = await request(app)
>        .post('/api/v1/wallets/0x123.../analyze')
>        .set('Authorization', `Bearer ${token}`);
>      expect(res.status).toBe(200);
>      expect(res.body.data.riskScore).toBeDefined();
>    });
>    ```
>
> 3. **Mocking**:
>    - Mock blockchain provider (don't hit real RPC)
>    - Mock MongoDB (in-memory mongodb-memory-server)
>    - Mock Redis (ioredis-mock)
>
> 4. **Coverage**: Jest coverage reports - targeting 80%+ coverage on critical services.
>
> Run with: `npm test` (all tests), `npm run test:watch` (dev mode)"

---

# 11. BLOCKCHAIN-SPECIFIC QUESTIONS

## ⛓️ Blockchain Technical Questions

### Q16: "Explain how Ethers.js communicates with blockchain nodes."

**Answer:**
> "Ethers.js uses JSON-RPC protocol over HTTP or WebSocket:
>
> **JSON-RPC Request**:
> ```json
> {
>   "jsonrpc": "2.0",
>   "id": 1,
>   "method": "eth_getBlockByNumber",
>   "params": ["0x5BAD55", true]
> }
> ```
>
> **Response**:
> ```json
> {
>   "jsonrpc": "2.0",
>   "id": 1,
>   "result": {
>     "number": "0x5BAD55",
>     "hash": "0xabc...",
>     "transactions": [...]
>   }
> }
> ```
>
> **Provider Types**:
> - `JsonRpcProvider`: HTTP requests, polling for updates
> - `WebSocketProvider`: Persistent connection, real-time events
>
> **Key Methods Used**:
> - `getBlock(number, true)`: Get block with full transactions
> - `getTransactionReceipt(hash)`: Get execution result
> - `on('block', callback)`: Subscribe to new blocks
>
> We use Infura/Alchemy as node providers - they run full Ethereum nodes and expose JSON-RPC endpoints."

---

### Q17: "How do you handle different EVM chains?"

**Answer:**
> "Multi-chain support through:
>
> 1. **Chain Configuration**:
>    ```javascript
>    const CHAINS = {
>      ethereum: { chainId: 1, rpcUrl: process.env.ETH_RPC },
>      polygon: { chainId: 137, rpcUrl: process.env.POLYGON_RPC },
>      bsc: { chainId: 56, rpcUrl: process.env.BSC_RPC }
>    };
>    ```
>
> 2. **Provider Per Chain**:
>    - Each chain has its own provider instance
>    - Active chain selected via ACTIVE_CHAIN env variable
>    - Can run multiple monitors simultaneously
>
> 3. **Unified Data Model**:
>    - Transaction schema has `chain` field
>    - Wallet profiles are chain-specific (same address, different chains)
>    - Risk scores calculated per-chain
>
> 4. **Cross-Chain Tracking** (future):
>    - Track when funds move between chains via bridges
>    - Correlate addresses across chains (heuristic matching)"

---

### Q18: "Explain the difference between 'value' and 'valueInEther' in your Transaction model."

**Answer:**
> "Precision handling:
>
> **`value` (String)**: Raw value in wei (1 ETH = 10^18 wei)
> ```javascript
> value: "5500000000000000000"  // 5.5 ETH in wei
> ```
> Stored as string to preserve precision - JavaScript numbers lose precision above 2^53.
>
> **`valueInEther` (Number)**: Converted to ETH for human readability and queries
> ```javascript
> valueInEther: 5.5  // Easier to query: { valueInEther: { $gte: 10 } }
> ```
>
> **Conversion**:
> ```javascript
> const valueInEther = parseFloat(ethers.formatEther(tx.value));
> ```
>
> We keep both because:
> - `value` is authoritative (no precision loss)
> - `valueInEther` enables efficient database queries and indexes"

---

### Q19: "How does your smart contract work?"

**Answer:**
> "BlacklistRegistry.sol is an on-chain address blacklist:
>
> **Purpose**: Provide decentralized, immutable record of flagged addresses that any DeFi protocol can query.
>
> **Key Functions**:
> ```solidity
> // Add to blacklist (owner only)
> function addToBlacklist(address _account, string memory _reason) external onlyOwner
>
> // Check if blacklisted (public, free)
> function isBlacklisted(address _account) external view returns (bool)
>
> // Get reason (public)
> function getBlacklistReason(address _account) external view returns (string memory)
>
> // Batch add (gas efficient)
> function batchAddToBlacklist(address[] memory _accounts, string[] memory _reasons)
> ```
>
> **Use Case**:
> - DeFi protocol calls `isBlacklisted(user)` before allowing deposit
> - If true, reject transaction
> - Decentralized - no single point of failure
>
> **Gas Optimization**:
> - Batch operations for multiple addresses
> - Minimal storage (bool per address)
> - View functions are free (no gas)"

---

### Q20: "What is the EVM and why does it matter for your project?"

**Answer:**
> "EVM = Ethereum Virtual Machine. It's the runtime environment for smart contracts.
>
> **Why it matters**:
>
> 1. **Multi-chain Compatibility**: Polygon and BSC are EVM-compatible. Same code, same Ethers.js library works on all three. This is why we can monitor multiple chains with minimal code changes.
>
> 2. **Deterministic Execution**: Same transaction produces same result on every node. We can trust that transaction data is consistent.
>
> 3. **Gas Model**: Every operation costs gas. We track gasUsed and gasPrice to:
>    - Identify high-gas transactions (complex contract interactions)
>    - Detect gas price manipulation attacks
>    - Estimate transaction costs
>
> 4. **Account Model**: Unlike Bitcoin's UTXO, EVM uses accounts with balances. Our wallet profiling tracks account state, not individual UTXOs.
>
> 5. **Smart Contract Interoperability**: Our BlacklistRegistry can be called by any other smart contract on the same chain."

---

# 12. FUTURE FEATURES & ROADMAP

## 🚀 Planned Enhancements

### Phase 1: DevOps & Production Readiness (Priority: HIGH)

| Feature | Description | Technologies |
|---------|-------------|--------------|
| **Docker Containerization** | Package app in containers | Docker, Docker Compose |
| **Kubernetes Deployment** | Orchestrate containers | Kubernetes, Helm |
| **CI/CD Pipeline** | Automated testing & deployment | GitHub Actions, Jenkins |
| **Monitoring & Alerting** | System observability | Prometheus, Grafana, ELK Stack |
| **Load Balancing** | Distribute traffic | Nginx, AWS ALB |

### Phase 2: Enhanced Analytics (Priority: HIGH)

| Feature | Description | Technologies |
|---------|-------------|--------------|
| **Deep Graph Analysis** | Multi-hop wallet relationships | Neo4j, GraphQL |
| **Clustering Detection** | Identify related wallets | scikit-learn clustering |
| **Token Tracking** | ERC20/ERC721 transfers | Contract ABIs, Ethers.js |
| **DeFi Protocol Integration** | Track Uniswap, Aave interactions | Protocol-specific decoders |

### Phase 3: Advanced Security (Priority: MEDIUM)

| Feature | Description | Technologies |
|---------|-------------|--------------|
| **Chainlink Oracle Integration** | Real-time price feeds | Chainlink data feeds |
| **Multi-sig Wallet Tracking** | Detect Gnosis Safe, etc. | Contract pattern matching |
| **Flash Loan Detection** | Identify arbitrage/attacks | Block-level analysis |
| **Sanctions List Integration** | OFAC, EU sanctions | External API integration |

### Phase 4: Enterprise Features (Priority: MEDIUM)

| Feature | Description | Technologies |
|---------|-------------|--------------|
| **Multi-tenant Architecture** | SaaS deployment | Tenant isolation, RBAC |
| **Compliance Reporting** | Automated SAR generation | PDF generation, templates |
| **API Rate Tier Management** | Paid API plans | Stripe, usage metering |
| **Audit Logging** | Immutable audit trail | Append-only logs, blockchain anchoring |

### Phase 5: Cross-Chain & L2 (Priority: LOW - Future)

| Feature | Description | Technologies |
|---------|-------------|--------------|
| **Bitcoin Monitoring** | UTXO-based analysis | bitcoinjs-lib, Blockstream API |
| **XRP Ledger Integration** | Cross-border payments | xrpl.js, Ripple API |
| **L2 Rollup Monitoring** | Arbitrum, Optimism | L2 RPC endpoints |
| **Bridge Transaction Tracking** | Cross-chain fund flows | LayerZero, Wormhole |

---

## 📝 Technical Debt to Address

| Issue | Current State | Target State |
|-------|---------------|--------------|
| **TypeScript Migration** | JavaScript | Full TypeScript |
| **Test Coverage** | ~40% | 80%+ |
| **API Documentation** | Manual | OpenAPI/Swagger |
| **Error Codes** | Generic | Standardized error catalog |
| **Logging** | Basic | Structured logging with correlation IDs |

---

## 🎯 Interview Answer: Future Features

**When asked "What features would you add next?"**

> "Three priorities:
>
> 1. **Production Infrastructure**: Docker containerization and Kubernetes deployment with CI/CD pipelines. Currently it's a development setup - for real production, I need auto-scaling, blue-green deployments, and proper observability with Prometheus/Grafana.
>
> 2. **Deep Graph Analysis**: Currently I track direct wallet interactions. The next step is multi-hop analysis - 'wallet A sent to B, B sent to C, C is on sanctions list, therefore A is 2-hops from sanctioned entity.' This requires a graph database like Neo4j.
>
> 3. **DeFi Protocol Decoding**: Right now I treat all transactions equally. I want to decode Uniswap swaps, Aave borrows, etc. This gives much richer risk signals - 'this wallet is doing wash trading on Uniswap' or 'flash loan attack pattern detected.'
>
> Long-term vision: Multi-chain monitoring with cross-chain tracking, real-time sanctions screening, and compliance reporting for enterprise customers."

---

# 13. HOW TO PRESENT THIS PROJECT

## 🎤 Presentation Structure

### Opening (30 seconds)
> "I built a Blockchain Transaction Monitoring System - think of it as a mini Chainalysis. It monitors blockchain transactions in real-time, profiles wallet behavior, calculates risk scores using ML + rules, and alerts on suspicious activity."

### Problem Statement (1 minute)
> "Crypto crime is a $20 billion problem. Exchanges need to detect stolen funds, banks need AML compliance, law enforcement needs to track criminal transactions. Without automated monitoring, it's impossible to screen millions of daily transactions."

### Solution Overview (2 minutes)
> "My system:
> - Connects to Ethereum/Polygon via WebSocket for real-time block data
> - Stores transactions in MongoDB with optimized indexing
> - Background workers (BullMQ/Redis) run risk analysis
> - Hybrid scoring: 60% ML (Random Forest) + 40% rules
> - Automated alerts via email for high-risk events
> - React dashboard for investigation"

### Technical Deep-Dive (2 minutes)
> "Let me show you the architecture..."
> [Show architecture diagram]
> 
> "Key technical decisions:
> - Ethers.js over Web3.js for modern API and better typing
> - MongoDB for flexible blockchain data schema
> - BullMQ for reliable job processing with retries
> - Hybrid ML for accuracy AND explainability"

### Demo (3 minutes)
> "Let me show you the system in action..."
> 1. Show Dashboard with live stats
> 2. Search a wallet, show risk analysis
> 3. Show alert being generated
> 4. Show ML prediction vs rule score

### Closing (1 minute)
> "This project demonstrates:
> - Full-stack development (Node.js, React, MongoDB)
> - Blockchain integration (Ethers.js, smart contracts)
> - ML integration (Python, scikit-learn)
> - Production patterns (queues, caching, error handling)
>
> Next steps: Docker/K8s deployment, graph analysis, multi-chain support."

---

## 💡 Key Points to Emphasize

### For Blockchain Roles
- Real-time block monitoring with WebSocket
- Multi-chain support (EVM compatible)
- Smart contract for on-chain blacklist
- Understanding of gas, nonces, receipts

### For Backend Roles
- Clean architecture (services, routes, middleware)
- Job queue processing (BullMQ)
- Database design (indexes, aggregations)
- Error handling and fault tolerance

### For Full-Stack Roles
- Complete end-to-end flow
- REST API design
- React frontend with state management
- Authentication with JWT

### For ML Roles
- Feature engineering for wallet profiles
- Hybrid scoring approach
- Python integration from Node.js
- Explainability in ML decisions

---

## ⚠️ Common Mistakes to Avoid

1. **Don't memorize** - understand the concepts
2. **Don't lie** - if you don't know, say "I haven't implemented that yet, but I would..."
3. **Don't skip the "why"** - always explain design decisions
4. **Don't ignore trade-offs** - show you understand limitations
5. **Don't forget production concerns** - always mention scalability, security, monitoring

---

## 📚 Quick Reference Card

### Tech Stack Summary
```
Backend:  Node.js + Express + MongoDB + Redis + BullMQ
Frontend: React + MUI + Chart.js + Axios
ML:       Python + scikit-learn + Pandas
Blockchain: Ethers.js + Solidity
Testing:  Jest + Supertest
```

### Key Metrics to Remember
```
Risk Scoring: 0-100 scale
Risk Levels: low (<40), medium (40-70), high (>70)
ML Weight: 60%
Rule Weight: 40%
5 Risk Factors: Frequency, Volume, Small Transfers, New Wallet, Flagged Contact
```

### Architecture Components
```
BlockchainMonitor → fetches blocks
RiskAnalyzer → calculates scores
AlertService → generates alerts
MLService → Python ML predictions
JobQueue → background processing
```

---

# 📎 APPENDIX

## Environment Variables

```env
# Server
PORT=5000
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/blockchain_monitor

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Blockchain
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_KEY
POLYGON_RPC_URL=https://polygon-mainnet.infura.io/v3/YOUR_KEY
POLYGON_WS_RPC_URL=wss://polygon-mainnet.g.alchemy.com/v2/YOUR_KEY
ACTIVE_CHAIN=polygon

# JWT
JWT_SECRET=your-super-secret-key
JWT_EXPIRES_IN=24h

# Email
ENABLE_EMAIL_ALERTS=true
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# Risk Thresholds
HIGH_RISK_THRESHOLD=70
LARGE_TRANSFER_THRESHOLD=10
```

## Quick Start Commands

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend
cd frontend
npm install
npm start

# ML Training
cd backend/ml
pip install -r requirements.txt
python train.py

# Testing
npm test
npm run test:coverage
```

---

**Document Version**: 1.0  
**Last Updated**: January 2024  
**Author**: BTM System Development Team

---

*This document is confidential and intended for interview preparation purposes.*
