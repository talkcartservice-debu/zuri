# Server Setup Instructions

## Starting the Backend Server

To use the enhanced chat features, you must start the backend server:

```bash
cd backend
npm install  # Install dependencies if not already installed
npm start    # Start the server (or node index.js)
```

## Server Configuration

The backend server is configured as follows:

- **HTTP API**: Runs on port 9000
- **WebSocket**: Also runs on port 9000 (shared server instance)
- **Environment**: Uses config from `backend/config/config.js`

## Required Environment Variables

Create a `.env` file in the `backend` directory with the following variables:

```
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
```

## Verification Steps

1. Start the server with `npm start`
2. Check the console for confirmation:
   - `HTTP Server running on http://localhost:9000`
   - `WebSocket server is running on port 9000`
3. Test the API endpoints:
   - Visit `http://localhost:9000/health` to verify HTTP server
   - The chat endpoints will be available once the server is running

## Troubleshooting

If you encounter a "404 Not Found" error:
- Verify the backend server is running
- Check that the port configuration matches in both frontend and backend
- Ensure MongoDB is accessible
- Verify all required environment variables are set

## Available Endpoints

Once the server is running, the following chat endpoints will be available:

- `GET /conversations/:userId` - Get user's conversation list
- `GET /messages?senderId=:id&receiverId=:id` - Get messages between users
- `POST /sendMessage` - Send a new message
- `GET /messages/search?userId=:id&query=:text` - Search messages
- `POST /messages/:messageId/react` - Add reaction to message
- `DELETE /messages/:messageId` - Delete a message