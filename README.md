# mmXev
1. Put your MongoDB Atlas link in .env after MONGODB_URI=
2. npm i
3. node server.js
4. Open http://localhost:3000

Website files are in public/. Payments also need the gateway (Node 24+), in a second terminal:
cd gateway, copy .env.example to .env, set UPI_ID and ADMIN_API_TOKEN, then npm i and npm run dev.
Use the same token as GATEWAY_ADMIN_TOKEN in the main .env.

## Demo data
npm run demo          adds 28 sample students and prints a student login
npm run demo:remove   removes them (do this before real use)
