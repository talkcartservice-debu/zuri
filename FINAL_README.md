# Zuri Dating App

Zuri is a comprehensive dating application built with React Native (frontend) and Node.js/Express (backend), completely rebuilt from scratch with enhanced features and improved architecture.

## 🚀 Features

- **User Authentication**: Secure JWT-based authentication system
- **Profile Management**: Complete profile creation and management
- **Smart Matching**: Algorithm-based matching system based on preferences
- **Real-time Chat**: Instant messaging with WebSocket support
- **Like & Rose System**: Interactive engagement features
- **Subscription Model**: Premium features with HingePlus/X tiers
- **Image Processing**: Cloudinary integration for media handling
- **Security**: Enhanced security with rate limiting, input validation, and JWT authentication

## 🛠️ Tech Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **Socket.IO** - Real-time communication
- **JWT** - Authentication
- **Cloudinary** - Image hosting
- **Bcrypt** - Password hashing

### Frontend
- **React Native** - Mobile framework
- **Expo** - Development platform
- **React Navigation** - Navigation system
- **Axios** - HTTP client
- **Socket.IO Client** - Real-time communication
- **AsyncStorage** - Local storage

## 📁 Project Structure

```
├── backend/              # Backend API server
│   ├── config/           # Configuration files
│   ├── db/               # Database models and connection
│   ├── utils/            # Utility functions
│   ├── index.js          # Main server file
│   └── .env              # Environment variables
├── frontend/             # React Native frontend
│   ├── components/       # Reusable UI components
│   ├── screens/          # Application screens
│   ├── navigation/       # Navigation configuration
│   ├── assets/           # Static assets
│   ├── urls/             # API endpoint configurations
│   ├── utils/            # Utility functions
│   ├── config/           # Configuration files
│   ├── __tests__/        # Frontend tests
│   ├── App.js            # Main application component
│   ├── AuthContext.js    # Authentication context
│   └── SocketContext.js  # WebSocket context
├── README.md             # Project documentation
└── PROJECT_SUMMARY.md    # Setup summary
```

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- MongoDB database
- Expo development environment

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the `backend` directory:
   ```
   PORT=9000
   WS_PORT=4000
   MONGODB_URI=mongodb://localhost:27017/zuri
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   JWT_SECRET=your_jwt_secret_here
   ```

4. Start the backend server:
   ```bash
   npm start
   ```
   The API server will run on `http://localhost:9000`
   The WebSocket server will run on `http://localhost:4000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the application:
   ```bash
   npx expo start
   ```

4. For iOS:
   ```bash
   npx expo start --ios
   ```

5. For Android:
   ```bash
   npx expo start --android
   ```

## 🌐 API Endpoints

### Authentication
- `POST /register` - User registration
- `POST /login` - User login
- `POST /sendOtp` - Send OTP for verification
- `POST /confirmSignup` - Confirm signup with OTP

### User Management
- `GET /user-info` - Get user information
- `GET /matches` - Get matches for user
- `GET /get-matches/:userId` - Get user matches
- `POST /like-profile` - Like a profile
- `GET /received-likes/:userId` - Get received likes
- `POST /create-match` - Create match

### Communication
- `POST /sendMessage` - Send message
- `GET /messages` - Get messages
- `POST /upload` - Upload images

### Premium Features
- `POST /subscribe` - Subscribe to premium
- `POST /payment-success` - Process payment
- `POST /send-rose` - Send rose

### System
- `GET /health` - Health check
- `GET /ping` - Ping endpoint

## 🔒 Security Features

- JWT token-based authentication
- Input validation and sanitization
- Rate limiting for sensitive endpoints
- Secure credential handling in environment variables
- Password hashing with bcrypt
- Request logging and monitoring

## 🎯 Key Improvements Over Original

1. **Clean Architecture**: Completely restructured with separation of concerns
2. **Enhanced Security**: Added JWT authentication, rate limiting, and input validation
3. **Real-time Features**: WebSocket integration for instant messaging
4. **Better UX**: Improved UI/UX with React Native components
5. **Scalable Design**: Modular architecture for easy maintenance
6. **Comprehensive API**: Full-featured REST API with all necessary endpoints

## 🏗️ Architecture Highlights

- **Centralized Configuration**: Single source of truth for all configuration values
- **Modular Design**: Well-organized components and services
- **Context Management**: Proper state management with React Context API
- **Error Handling**: Comprehensive error handling and validation
- **Environment Support**: Different environments (development, production)

## 📱 Mobile Features

- Cross-platform compatibility (iOS & Android)
- Responsive design for various screen sizes
- Offline capability for cached data
- Push notification ready
- Camera integration for photo uploads

## 🧪 Testing

The application includes:
- API endpoint testing
- Authentication flow testing
- Real-time communication testing
- Data validation testing

## 🚀 Deployment

1. Set up MongoDB Atlas for production database
2. Configure Cloudinary for image hosting
3. Set environment variables for production
4. Deploy backend to cloud platform (Heroku, AWS, etc.)
5. Build and deploy frontend using Expo

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

---

**Zuri Dating App** - Connecting hearts in the digital world!