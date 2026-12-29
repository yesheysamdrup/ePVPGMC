const express = require('express');
const mysql = require('mysql2');
//const mysql = require('mysql2/promise');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const { Parser } = require('json2csv');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const axios = require('axios'); // To call external APIs like DeepAI
const shapefile = require('shapefile');
const turf = require('@turf/turf');
const multer = require('multer');
const basicAuth = require('basic-auth');
//const sharp = require('sharp');
require('dotenv').config();
const crypto = require('crypto');
//app.use(express.json()); // to parse JSON request bodies

const session = require('express-session');

const app = express();
const PORT = 3000;

app.use(session({
  secret: process.env.SESSION_SECRET, // set this in your environment
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: 'auto',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  } // set to true if using HTTPS
}));

const bcrypt = require('bcrypt');
const { console } = require('inspector');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});


// Middleware to set security headers
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY'); // or 'SAMEORIGIN'
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'"); // or specify allowed origins
  next();
});

// ********************************************
// Define your base URL (adjust as needed)
// Use the ngrok URL if you are using ngrok for external access
const BASE_URL = "http://localhost:3000"
//const BASE_URL = "http://172.30.84.124:3000"
//const BASE_URL = "https://epropertyvaluation.gmc.bt"
//https://be41-157-10-143-2.ngrok-free.app
//**********************************************

// // External server URLs
// const FETCH_SERVER_URL = 'https://172.30.85.154:3306/4b3e-157-10-143-2.ngrok-free.app/api/fetch-data'; // Replace PORT and endpoint
// const SUBMIT_SERVER_URL = 'http://157.10.136.152:PORT/api/submit-data'; // Replace PORT and endpoint
// //157.10.136.152
//-------------------
//Database connection
// Use mysql2/promise for easier async/await
//-------------------

// const connection = mysql.createPool({
//   host: process.env.DB_HOST,
//   user: process.env.DB_USER,
//   password: process.env.DB_PASSWORD,
//   database: process.env.DB_NAME,
//   waitForConnections: true,
//   connectionLimit: 10,
//   queueLimit: 0
// });

// Wrap pool with promise API
const promisePool = pool.promise();

// // Test database connection on startup
connection.getConnection((err, conn) => {
    if (err) {
        console.error('Database Connection Error:', err.stack);
        // Depending on severity, you might want to exit the process here
        // process.exit(1);
        return;
    }
    console.log('✅ Connected to the MySQL database (using pool)');
    conn.release(); // Release the connection
});

// (async () => {
//   try {
//     const conn = await pool.getConnection();
//     console.log('✅ Connected to the MySQL database (using pool)');
//     conn.release();
//   } catch (err) {
//     console.error('Database Connection Error:', err);
//   }
// })();



// Middleware - Order matters!
// CORS middleware should be among the first to handle preflight requests
app.use(cors({
    origin: '*', // Allow all origins for development. For production, specify your frontend origin(s).
    methods: ['GET', 'POST', 'PUT', 'DELETE'], // Allowed HTTP methods
    allowedHeaders: ['Content-Type', 'Authorization'] // Allowed headers
}));

//const cors = require('cors');

//app.use(cors()); // Enable CORS for all routes

app.use(cors({
    origin: 'https://epropertyvaluation.gmc.bt', // or '*' to allow all origins (not recommended for production)
}));

// Body parsing middleware
app.use(express.json()); // For parsing application/json
app.use(express.urlencoded({ extended: true })); // For parsing application/x-www-form-urlencoded
app.use(bodyParser.json()); // Redundant if using express.json() and express.urlencoded()
app.set('trust proxy', 1)


// Middleware to check if user is authenticated
function ensureAuthenticated(req, res, next) {
    console.log(req.session, req.session.user);
  if (req.session && req.session.user) {
    // User is authenticated
    return next();
  } else {
    // Redirect to login or show an error
    //res.redirect('/index.html');
  }
}


//Middleware for session handling
// Middleware to check login
function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  } else {
    res.redirect('/index.html');
  }
}

// Serve the protected page
app.get('/main.html',isAuthenticated, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'main.html'));
});

// Serve the protected page
app.get('/mainu2.html',isAuthenticated, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'mainu2.html'));
});

// Serve the protected page
app.get('/searchcompensationbyCID.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'searchcompensationbyCID.html'));
});

// Serve the protected page
app.get('/searchcompensationbyCID.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'searchcompensationByAoI.html'));
});

// Serve the protected page
app.get('/repStructureAll.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'repStructureAll.html'));
});

// Serve the protected page
app.get('/pbfodder.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'pbfodder.html'));
});

// Serve the protected page
app.get('/pbfruits.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'pbfruits.html'));
});


// Serve the protected page
app.get('/editBoQTable.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'editBoQTable.html'));
});

// Serve the protected page
app.get('/verifyGMCLandTransaction.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'verifyGMCLandTransaction.html'));
});

// Serve the protected page
app.get('/GMCLandTransaction.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'GMCLandTransaction.html'));
});

// Serve the protected page
app.get('/approve.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'approve.html'));
});

// Serve the protected page
app.get('/approveFinal.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'approveFinal.html'));
});
// Serve the protected page
app.get('/gmclandstats.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'gmclandstats.html'));
});
// // Serve the protected page
// app.get('/pbStructure.html', isAuthenticated, (req, res) => {
//   console.log(req.session);
//   res.sendFile(path.join(__dirname, 'public', 'pbStructure.html'));
// });


// Serve the protected page
app.get('/pbtrees.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'pbtrees.html'));
});

// Serve the protected page
app.get('/landedFodder.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'landedFodder.html'));
});

// Serve the protected page
app.get('/landedFruits.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'landedFruits.html'));
});


// Serve the protected page
app.get('/landedStructure.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'landedStructure.html'));
});


// Serve the protected page
app.get('/landedTrees.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'landedTrees.html'));
});

// Serve the protected page
app.get('/fallowlandbyLandTypewise.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'fallowlandbyLandTypewise.html'));
});


// Serve the protected page
app.get('/BoQ-form.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'BoQ-form.html'));
});

// Serve the protected page
app.get('/structuremanage.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'structuremanage.html'));
});

// Serve the protected page
app.get('/repIndividualBuildingBoQ.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'repIndividualBuildingBoQ.html'));
});

// Serve the protected page
app.get('/registration.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'registration.html'));
});

// Serve the protected page
app.get('/repFruits_new.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'repFruits_new.html'));
});

// Serve the protected page
app.get('/pbfruits_new.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'pbfruits_new.html'));
});

// Serve the protected page
app.get('/editFodder.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'editFodder.html'));
});


// Serve the protected page
app.get('/gmctrees.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'gmctrees.html'));
});


// Serve the protected page
app.get('/updategeoloc.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'updategeoloc.html'));
});

// Serve the protected page
app.get('/mainu3.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'mainu3.html'));
});


// Serve the protected page
app.get('/mainu4.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'mainu4.html'));
});


// Serve the protected page
app.get('/mainu5.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'mainu5.html'));
});


// Serve the protected page
app.get('/searchTreeGeplocaion.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'searchTreeGeplocaion.html'));
});


// Serve the protected page
app.get('/viewtreerecordAll.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'viewtreerecordAll.html'));
});


// Serve the protected page
app.get('/searchTreebyCID.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'searchTreebyCID.html'));
});


// Serve the protected page
app.get('/searchtreephoto.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'searchtreephoto.html'));
});


// Serve the protected page
app.get('/treephoto.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'treephoto.html'));
});


// Serve the protected page
app.get('/gmctreeplantation.html', isAuthenticated, (req, res) => {
  console.log(req.session);
  res.sendFile(path.join(__dirname, 'public', 'gmctreeplantation.html'));
});

//check log in 
app.get('/api/checkLogin', (req, res) => {
  if (req.session && req.session.user) {
    res.json({ loggedIn: true, username: req.session.user.username });
  } else {
    res.json({ loggedIn: false });
  }
});

// Middleware to prevent caching
function noCache(req, res, next) {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
}
// Inside your route handler:
// app.post('/registeruser', async (req, res) => {
//     const { username, password, contact, email} = req.body;
//     if (!username || !password) {
//         return res.status(400).send('Username and password are required.');
//     }

//     try {
//         const hashedPassword = await bcrypt.hash(password, 10);

//         // Either:
//         await pool.execute(
//             'INSERT INTO userT (user, password, contact,email) VALUES (?,?,?,?)',
//             [username, hashedPassword,contact, email]
//         );
//         res.send('User registered successfully!');
//     } catch (err) {
//         console.error(err);
//         if (err.code === 'ER_DUP_ENTRY') {
//             res.status(409).send('Username already exists.');
//         } else {
//             res.status(500).send('Error registering user.');
//         }
//     }
// });
app.post('/registeruser', async (req, res) => {
  const { username, password, contact, email } = req.body;

  if (!username || !password) {
    return res.status(400).send('Username and password are required.');
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.execute(
      'INSERT INTO userT (`user`, `password`, contact, email) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, contact, email]
    );

    res.send('User registered successfully!');
  } catch (err) {
    console.error(err);

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).send('Username already exists.');
    }

    res.status(500).send('Error registering user.');
  }
});

// // Your login route
// app.post('/login', (req, res) => {
//   const { user, password } = req.body;
//   console.log('Received login:', user, password);
  
//   // Get a connection from the pool
//   connection.getConnection((err, conn) => {
//     if (err) {
//       console.error('Error getting connection:', err);
//       return res.status(500).json({ success: false, message: 'Database connection error' });
//     }
//     // Query the user
//     conn.query('SELECT * FROM users WHERE user = ?', [user], async (err, results) => {
//       conn.release();

//       if (err) {
//         console.error('Query error:', err);
//         return res.status(500).json({ success: false, message: 'Query error' });
//       }

//       if (results.length === 0) {
//         return res.status(401).json({ success: false, message: 'Invalid username or password' });
//       }

//       const userRecord = results[0];

//       try {
//         const match = await bcrypt.compare(password, userRecord.password);
//         if (match) {
//           req.session.user = { username: userRecord.user };
//           res.redirect('/main.html');
//           //res.json({ success: true, message: 'Login successful' });
//         } else {
//           res.status(401).json({ success: false, message: 'Invalid username or password' });
//         }
//       } catch (bcryptErr) {
//         console.error('Error comparing passwords:', bcryptErr);
//         res.status(500).json({ success: false, message: 'Server error' });
//       }
//     });
//   });
// });
// // Your login route
// app.post('/login', (req, res) => {
//   const { user, password, userlevel } = req.body;
//   console.log('Received login:', user, password, userlevel);
  
//   // Get a connection from the pool
//   connection.getConnection((err, conn) => {
//     if (err) {
//       console.error('Error getting connection:', err);
//       return res.status(500).json({ success: false, message: 'Database connection error' });
//     }
//     // Query the user
//     conn.query('SELECT * FROM userT WHERE user = ?', [user], async (err, results) => {
//       conn.release();

//       if (err) {
//         console.error('Query error:', err);
//         return res.status(500).json({ success: false, message: 'Query error' });
//       }

//       if (results.length === 0) {
//         return res.status(401).json({ success: false, message: 'Invalid username or password' });
//       }

//       const userRecord = results[0];

//       try {
//         const match = await bcrypt.compare(password, userRecord.password);
//         if (match) {
//           req.session.user = { username: userRecord.user };
//           // Send JSON with user level, no redirect
//           // Assuming your user table has a 'userLevel' field
//           return res.json({ success: true, userlevel: userRecord.userlevel });
//         } else {
//           return res.status(401).json({ success: false, message: 'Invalid username or password' });
//         }
//       } catch (bcryptErr) {
//         console.error('Error comparing passwords:', bcryptErr);
//         return res.status(500).json({ success: false, message: 'Server error' });
//       }
//     });
//   });
// });
app.post('/login', async (req, res) => {
  const { user, password } = req.body;

  if (!user || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username and password are required'
    });
  }

  try {
    const [results] = await pool.execute(
      'SELECT * FROM userT WHERE user = ?',
      [user]
    );

    if (results.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    const userRecord = results[0];
    const match = await bcrypt.compare(password, userRecord.password);

    if (!match) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    req.session.user = { username: userRecord.user };

    return res.json({
      success: true,
      userlevel: userRecord.userlevel
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});


app.post('/logout', (req, res) => {
    req.session.destroy(err=>{
        if (err){
            return res.status(500).send("Logout Failed.");
        }
        return res.status(200).send("Logout successful.");
    });
});

// // Protect route
// app.get('/index.html', (req, res) => {
//   res.sendFile(path.join(__dirname, 'public', 'index.html'));
// });

app.use(express.static('public'));

//app.use('/public', auth, express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'public')));
// Serve uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// If you're using EJS templating
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// // Route for the main index page (if you have one in 'public')
// app.get('/', (req, res) => {
//     res.sendFile(path.join(__dirname, 'public', 'index.html'));
// });

//-----------------------------------------------
// Route to get the boundary wise plots and area
//-----------------------------------------------
// SELECT boundary, COUNT(*) AS plot_count, SUM(tos_area) AS total_area
        // FROM masterthrams
        //GROUP BY boundary;
app.get('/boundary-stats', async (req, res) => {
    const query = `SELECT COUNT(*) AS plot_count, SUM(tos_area) AS total_area
        FROM GMCMasterData;`;
    try {
        const [results] = await connection.promise().query(query);
        res.json(results);
    } catch (err) {
        console.error("Database query error:", err);
        res.status(500).send(err);
    }
});


//Fetch Data from 1phasetables
app.post('/fetch-datafruits', (req, res) => {
    const { cid, fruit_plotid } = req.body;

    // Validate at least one input
    if (!cid && !fruit_plotid) {
        return res.status(400).json({ status: 'error', message: 'CID or Plot ID is required' });
    }

    // Build dynamic query
    let query = 'SELECT fruitTenantCID, claimant, plotid, fruitType,fruitYear,fruitbearingcount,fruitTenantcontact, fruitTenantDkacct FROM fruits WHERE';
    const conditions = [];
    const values = [];

    if (cid) {
        conditions.push('fruitTenantCID = ?');
        values.push(cid);
    }
    if (fruit_plotid) {
        conditions.push('plotid = ?');
        values.push(fruit_plotid);
    }
    // if (thram) {
    //     conditions.push('thram = ?');
    //     values.push(thram);
    // }

    // Join conditions with 'AND'
    query += ' ' + conditions.join(' AND ');

    connection.query(query, values, (err, result) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).json({ status: 'error', message: 'Database query error' });
        }

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'No matching records found' });
        }

        // Send the first record's owner info and all plots
        res.json({
            status: 'success',
            data: {
                fruitTenantCID: result[0].fruitTenantCID,
                claimant: result[0].claimant,
                fruitTenantcontact: result[0].fruitTenantcontact,
                fruitTenantDkacct: result[0].fruitTenantDkacct,
                plots: result.map(row => ({
                    plotid: row.plotid,
                    fruitType:row.fruitType,
                    fruitYear:row.fruitYear,
                    fruitbearingcount:row.fruitbearingcount
                }))
            }
        });
    });
});

// API endpoint to fetch fruit rates
app.get('/get-fruit-rates', (req, res) => {
  const query = `
    SELECT ID, fname, YRT, y0, y1, y2, y3, y4, y5
    FROM fruitsrate
  `;
  connection.query(query, (err, results) => {
    if (err) {
      console.error('Error fetching data:', err);
      res.status(500).json({ error: 'Failed to fetch data' });
      return;
    }
    // Log the received data
    console.log('Fruit rates data received from DB:', results);
    res.json(results);
  });
});

// app.post('/update-fruit-info', (req, res) => {
//   const {
//     cid,
//     plotID,
//     thram,
//     fruitTenantCID,
//     claimant,
//     fruitTenantContact,
//     fruitTenantDkacc,
//     tag
//   } = req.body;

//   // Validate input
//   if (!cid && !plotID && !thram) {
//     return res.status(400).json({ status: 'error', message: 'Provide CID, Plot ID, or Thram to identify the record' });
//   }

//   const conditions = [];
//   const values = [];

//   if (cid) {
//     conditions.push('owner_cid = ?');
//     values.push(cid);
//   }
//   if (plotID) {
//     conditions.push('fruit_plotid = ?');
//     values.push(plotID);
//   }
//   if (thram) {
//     conditions.push('thram = ?');
//     values.push(thram);
//   }

//   const updateFields = [];
//   const updateValues = [];

//   if (typeof fruitTenantCID !== 'undefined') {
//     updateFields.push('fruitTenantCID = ?');
//     updateValues.push(fruitTenantCID);
//   }
//  if (typeof claimant !== 'undefined') {
//     updateFields.push('claimant = ?');
//     updateValues.push(claimant);
//   }
//   if (typeof fruitTenantContact !== 'undefined') {
//     updateFields.push('fruitTenantContact = ?');
//     updateValues.push(fruitTenantContact);
//   }
//   if (typeof fruitTenantDkacc !== 'undefined') {
//     updateFields.push('fruitTenantDkacc = ?');
//     updateValues.push(fruitTenantDkacc);
//   }
//  if (typeof tag !== 'undefined') {
//     updateFields.push('scannedfileauthletter = ?');
//     updateValues.push(tag);
//   }


//   if (updateFields.length === 0) {
//     return res.status(400).json({ status: 'error', message: 'No fields to update' });
//   }

//   // Combine all parameters
//   const allValues = [...updateValues, ...values];

//   const query = `
//     UPDATE 1phasefruits
//     SET ${updateFields.join(', ')}
//     WHERE ${conditions.join(' AND ')}
//   `;

//   // Debug logs
//   console.log('SQL Query:', query);
//   console.log('Values:', allValues);

//   connection.query(query, allValues, (err, result) => {
//     if (err) {
//       console.error('Update error:', err);
//       return res.status(500).json({ status: 'error', message: 'Database update error' });
//     }
//     // Check if rows were affected
//     if (result.affectedRows === 0) {
//       return res.json({ status: 'error', message: 'No matching record found' });
//     }
//     res.json({ status: 'success' });
//   });
// });

//update compensation details fruits
// POST endpoint for update/insertion
app.post('/update-fruits', async (req, res) => {
  const dataObject = req.body;

  console.log('Received dataObject:', dataObject);

  const {
    fruitTenantCID,
    claimant,
    plotid,
    fruitType,
    fruitbearingCount,
    fruitYear,
    fruitOwnerTenant,
    fruitTenantcontact,
    fruitTenantDkacct,
    Rate,
    Amount
  } = dataObject;

  if (!fruitTenantCID) {
    return res.status(400).json({ message: 'Missing fruitTenantCID' });
  }

  let connection;

  try {
    // Use promise-based pool
    connection = await promisePool.getConnection();

    const [rows] = await connection.execute(
      'SELECT * FROM fruits WHERE fruitTenantCID = ?',
      [fruitTenantCID]
    );

    if (rows.length > 0) {
      await connection.execute(
        `UPDATE fruits SET 
          claimant = ?, 
          plotid = ?, 
          fruitType = ?, 
          fruitbearingCount = ?, 
          fruitYear = ?, 
          friutOwnerTenant = ?, 
          fruitTenantcontact = ?, 
          fruitTenantDkacct = ?, 
          Rate = ?, 
          Amount = ?
        WHERE fruitTenantCID = ?`,
        [
          claimant,
          plotid,
          fruitType,
          fruitbearingCount,
          fruitYear,
          fruitOwnerTenant,
          fruitTenantcontact,
          fruitTenantDkacct,
          Rate,
          Amount,
          fruitTenantCID
        ]
      );
      res.json({ message: 'Record updated' });
    } else {
      await connection.execute(
        `INSERT INTO fruits (
          fruitTenantCID,
          claimant,
          plotid,
          fruitType,
          fruitbearingCount,
          fruitYear,
          friutOwnerTenant,
          fruitTenantcontact,
          fruitTenantDkacct,
          Rate,
          Amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          fruitTenantCID,
          claimant,
          plotid,
          fruitType,
          fruitbearingCount,
          fruitYear,
          fruitOwnerTenant,
          fruitTenantcontact,
          fruitTenantDkacct,
          Rate,
          Amount
        ]
      );
      res.json({ message: 'New record added' });
    }
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ message: 'Database error' });
  } finally {
    if (connection) connection.release();
  }
});


app.post('/update-fruit-info', (req, res) => {
  const {
    cid,
    plotID,
    fruitTenantCID,
    claimant,
    fruitTenantcontact,
    fruitTenantDkacct,
    fruitYear,
    fruitbearingcount
  } = req.body;

  // Validate identifiers
  if (!cid && !plotID) {
    return res.status(400).json({ status: 'error', message: 'Provide CID or Plot ID to identify the record' });
  }

  // Build WHERE clause with placeholders
  const conditions = [];
  const conditionValues = [];

  if (cid) {
    conditions.push('fruitTenantCID = ?');
    conditionValues.push(cid);
  }
  if (plotID) {
    conditions.push('plotid = ?');
    conditionValues.push(plotID);
  }
//   if (thram) {
//     conditions.push('thram = ?');
//     conditionValues.push(thram);
//   }

  // Whitelist allowed update fields
  const allowedFields = {
    fruitTenantCID: 'fruitTenantCID',
    claimant: 'claimant',
    fruitTenantcontact: 'fruitTenantcontact',
    fruitTenantDkacct: 'fruitTenantDkacct',
    fruitYear: 'fruitYear',
    fruitbearingcount: 'fruitbearingcount'
  };

  const updateFields = [];
  const updateValues = [];

  for (const key in allowedFields) {
    if (typeof req.body[key] !== 'undefined') {
      updateFields.push(`${allowedFields[key]} = ?`);
      updateValues.push(req.body[key]);
    }
  }

  if (updateFields.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  // Construct the SQL with placeholders
  const sql = `
    UPDATE fruits
    SET ${updateFields.join(', ')}
    WHERE ${conditions.join(' AND ')}
  `;

  // Combine update values with condition values
  const allValues = [...updateValues, ...conditionValues];

  // Execute the parameterized query
  connection.query(sql, allValues, (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.status(500).json({ status: 'error', message: 'Database update error' });
    }
    if (result.affectedRows === 0) {
      return res.json({ status: 'error', message: 'No matching record found' });
    }
    res.json({ status: 'success' });
  });
});

//Fetch Data from fodder
app.post('/fetch-datafodder', (req, res) => {
    const { cid, plotid, thram } = req.body;

    // Validate at least one input
    if (!cid && !plotid && !thram) {
        return res.status(400).json({ status: 'error', message: 'CID, Plot ID, or Thram is required' });
    }

    // Build dynamic query
    let query = `
        SELECT 
            f.tcid, 
            f.claimant, 
            f.plotid, 
            ft.fodder AS fodderTypeName, -- assuming fodderTypeName is the descriptive field
            f.fodderArea,
            f.fodderCount,
            f.fodderTcontact,
            f.fodderTdkacc,
            f.Rate,
            f.Amount
        FROM fodder f
        INNER JOIN fodderType ft ON f.fodderType = ft.id
    `;

    const conditions = [];
    const values = [];

    if (cid) {
        conditions.push('f.tcid = ?');
        values.push(cid); // corrected from tcid to cid
    }
    if (plotid) {
        conditions.push('f.plotid = ?');
        values.push(plotid);
    }
    if (thram) {
        conditions.push('f.thram = ?');
        values.push(thram);
    }

    // Append WHERE clause if there are conditions
    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
    }

    // Execute query
    connection.query(query, values, (err, result) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).json({ status: 'error', message: 'Database query error' });
        }

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'No matching records found' });
        }

        // Send the first record's owner info and all plots
        res.json({
            status: 'success',
            data: {
                cid: result[0].tcid,
                claimant: result[0].claimant,
                plots: result.map(row => ({
                    plotid: row.plotid,
                    tcid: row.tcid,
                    claimant: row.claimant,
                    fodderTypeName: row.fodderTypeName,
                    fodderTcontact: row.fodderTcontact,
                    fodderTdkacc: row.fodderTdkacc,
                    Rate: row.Rate,
                    Amount: row.Amount
                }))
            }
        });
    });
});

// app.post('/update-fodder-info', (req, res) => {
//   console.log('Received body:', req.body); 
//   const {
//     tcid,
//     plotID,
//     claimant,
//     fodderTenantContact,
//     fodderTenantDkacc,
//     tag
//   } = req.body;

//   // Check that at least one of the identifiers is provided
//   if (!tcid && !plotID) {
//     return res.status(400).json({ status: 'error', message: 'Provide CID and Plot ID to identify the record' });
//   }

//   // Build dynamic WHERE clause based on which identifier is provided
//   let whereClause = '';
//   const values = [];

//   if (tcid) {
//     whereClause = 'cid = ?';
//     values.push(tcid);
//   } 
//   // else if (plotID) {
//   //   whereClause = 'plotid = ?';
//   //   values.push(plotID);
//   // } else if (thram) {
//   //   whereClause = 'thram = ?';
//   //   values.push(thram);
//   //}

//   const updateFields = [];
//   const updateValues = [];

//   if (typeof tcid !== 'undefined') {
//     updateFields.push('tcid = ?');
//     updateValues.push(tcid);
//   }
//   if (typeof claimant !== 'undefined') {
//     updateFields.push('claimant = ?');
//     updateValues.push(claimant);
//   }
//   if (typeof fodderTenantContact !== 'undefined') {
//     updateFields.push('fodderTenantContact = ?');
//     updateValues.push(fodderTenantContact);
//   }
//   if (typeof fodderTenantDkacc !== 'undefined') {
//     updateFields.push('fodderTenantDkacc = ?');
//     updateValues.push(fodderTenantDkacc);
//   }
//   if (typeof tag !== 'undefined') {
//     updateFields.push('scannedfileauthletter = ?');
//     updateValues.push(tag);
//   }

//   if (updateFields.length === 0) {
//     return res.status(400).json({ status: 'error', message: 'No fields to update' });
//   }

//   const sql = `
//     UPDATE fodder
//     SET ${updateFields.join(', ')}
//     WHERE ${whereClause}
//   `;

//   const allValues = [...updateValues, ...values];

//   // Log the SQL and parameters for debugging
//   console.log('Executing SQL:', sql);
//   console.log('With values:', allValues);

//   // First, verify the record exists
//   connection.query(`SELECT * FROM fodder WHERE ${whereClause}`, values, (err, rows) => {
//     if (err) {
//       console.error('Select error:', err);
//       return res.status(500).json({ status: 'error', message: 'Database error during verification' });
//     }

//     if (rows.length === 0) {
//       return res.json({ status: 'error', message: 'No matching record found' });
//     }

//     // Proceed with the update
//     connection.query(sql, allValues, (err, result) => {
//       if (err) {
//         console.error('Update error:', err);
//         return res.status(500).json({ status: 'error', message: 'Database update error' });
//       }

//       console.log('Update affected rows:', result.affectedRows);
//       if (result.affectedRows === 0) {
//         return res.json({ status: 'error', message: 'No rows updated' });
//       }

//       return res.json({ status: 'success' });
//     });
//   });
// });
app.post('/update-fodder-info', (req, res) => {
  console.log('Received body:', req.body); 
  const {
    tcid,
    plotID,
    claimant,
    fodderTenantContact,
    fodderTenantDkacc,
    tag
  } = req.body;

  if (!tcid && !plotID) {
    return res.status(400).json({ status: 'error', message: 'Provide CID or Plot ID to identify the record' });
  }

  // Build WHERE clause
  let whereClause = '';
  const values = [];

  if (tcid) {
    whereClause = 'cid = ?';
    values.push(tcid);
  } else if (plotID) {
    whereClause = 'plotid = ?'; // or the correct column name
    values.push(plotID);
  }

  // Check if whereClause is set
  if (!whereClause) {
    return res.status(400).json({ status: 'error', message: 'Provide CID or Plot ID to identify the record' });
  }

  // Prepare update fields
  const updateFields = [];
  const updateValues = [];

  if (typeof tcid !== 'undefined') {
    updateFields.push('cid = ?');
    updateValues.push(tcid);
  }
  if (typeof claimant !== 'undefined') {
    updateFields.push('claimant = ?');
    updateValues.push(claimant);
  }
  if (typeof fodderTenantContact !== 'undefined') {
    updateFields.push('fodderTenantContact = ?');
    updateValues.push(fodderTenantContact);
  }
  if (typeof fodderTenantDkacc !== 'undefined') {
    updateFields.push('fodderTenantDkacc = ?');
    updateValues.push(fodderTenantDkacc);
  }
  if (typeof tag !== 'undefined') {
    updateFields.push('scannedfileauthletter = ?');
    updateValues.push(tag);
  }

  if (updateFields.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  const sql = `
    UPDATE fodder
    SET ${updateFields.join(', ')}
    WHERE ${whereClause}
  `;

  const allValues = [...updateValues, ...values];

  // Log the SQL and parameters
  console.log('Executing SQL:', sql);
  console.log('With values:', allValues);

  // Verify record exists
  console.log('Verifying record with SQL:', `SELECT * FROM fodder WHERE ${whereClause}`);
  console.log('With parameters:', values);

  connection.query(`SELECT * FROM fodder WHERE ${whereClause}`, values, (err, rows) => {
    if (err) {
      console.error('Select error:', err);
      return res.status(500).json({ status: 'error', message: 'Database error during verification' });
    }

    if (rows.length === 0) {
      return res.json({ status: 'error', message: 'No matching record found' });
    }

    // Proceed with update
    connection.query(sql, allValues, (err, result) => {
      if (err) {
        console.error('Update error:', err);
        return res.status(500).json({ status: 'error', message: 'Database update error' });
      }

      console.log('Update affected rows:', result.affectedRows);
      if (result.affectedRows === 0) {
        return res.json({ status: 'error', message: 'No rows updated' });
      }

      return res.json({ status: 'success' });
    });
  });
});




// Fetch record by CID and new update record for fodder
app.get('/get-fodder-by-cid', (req, res) => {
  const { cid } = req.query;
  if (!cid) {
    return res.json({ status: 'error', message: 'CID is required' });
  }
  const sql = 'SELECT * FROM fodder WHERE tcid = ?';
  connection.query(sql, [cid], (err, rows) => {
    if (err) {
      console.error('Error fetching record:', err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    if (rows.length === 0) {
      return res.json({ status: 'error', message: 'No record found' });
    }
    res.json({ status: 'success', record: rows[0] });
  });
});

// Fetch record by PlotID
app.get('/get-fodder-by-plotid', (req, res) => {
  const { plotid } = req.query;
  if (!plotid) {
    return res.json({ status: 'error', message: 'PlotID is required' });
  }
  const sql = 'SELECT * FROM fodder WHERE plotid = ?';
  connection.query(sql, [plotid], (err, rows) => {
    if (err) {
      console.error('Error fetching record:', err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    if (rows.length === 0) {
      return res.json({ status: 'error', message: 'No record found' });
    }
    res.json({ status: 'success', record: rows[0] });
  });
});

// Update record
// app.post('/update-fodder', (req, res) => {

//   //console.log('CID:', cid,tcid);
//   const {
//     tcid,
//     plotid,
//     claimant,
//     fodderType,
//     fodderArea,
//     fodderCount,
//     ownerortenant,
//     fodderTcontact,
//     fodderOwnerdkacc,
//     fodderTdkacc
//   } = req.body;

//   if (!tcid) {
//     return res.json({ status: 'error', message: 'Record CID / PlotID is required' });
//   }

//   const updateFields = [];
//   const updateValues = [];

//   if (tcid !== undefined) {
//     updateFields.push('tcid = ?');
//     updateValues.push(tcid);
//   }
//   if (plotid !== undefined) {
//     updateFields.push('plotid = ?');
//     updateValues.push(plotid);
//   }

//   if (claimant !== undefined) {
//     updateFields.push('claimant = ?');
//     updateValues.push(claimant);
//   }
//   if (fodderType !== undefined) {
//     updateFields.push('fodderType = ?');
//     updateValues.push(fodderType);
//   }
//   if (fodderArea !== undefined) {
//     updateFields.push('fodderArea = ?');
//     updateValues.push(fodderArea);
//   }
//   if (fodderCount !== undefined) {
//     updateFields.push('fodderCount = ?');
//     updateValues.push(fodderCount);
//   }
//   if (ownerortenant !== undefined) {
//     updateFields.push('ownerortenant = ?');
//     updateValues.push(ownerortenant);
//   }
//   if (fodderTcontact !== undefined) {
//     updateFields.push('fodderTcontact = ?');
//     updateValues.push(fodderTcontact);
//   }
//   if (fodderOwnerdkacc !== undefined) {
//     updateFields.push('fodderOwnerdkacc = ?');
//     updateValues.push(fodderOwnerdkacc);
//   }
//   if (fodderTdkacc !== undefined) {
//     updateFields.push('fodderTdkacc = ?');
//     updateValues.push(fodderTdkacc);
//   }

//   if (updateFields.length === 0) {
//     return res.json({ status: 'error', message: 'No fields to update' });
//   }

//   const sql = `UPDATE fodder SET ${updateFields.join(', ')} WHERE tcid = ?`;
//   const params = [...updateValues, tcid];

//   connection.query(sql, params, (err, result) => {
//     if (err) {
//       console.error('Update error:', err);
//       return res.json({ status: 'error', message: 'Database update error' });
//     }
//     if (result.affectedRows === 0) {
//       return res.json({ status: 'error', message: 'No record updated' });
//     }
//     res.json({ status: 'success', message: 'Record updated successfully' });
//   });
// });
app.post('/update-fodder1', (req, res) => {
  const {
    tcid,
    plotid,
    claimant,
    fodderType,
    fodderArea,
    fodderCount,
    ownerortenant,
    fodderTcontact,
    fodderOwnerdkacc,
    fodderTdkacc
  } = req.body;

  // Determine whether to use plotid or tcid
  let usePlotID = false;
  let whereField = null;
  let whereValue = null;

  if (plotid) {
    usePlotID = true;
  }

  if (usePlotID) {
    whereField = 'plotid';
    whereValue = plotid;
  } else if (tcid) {
    whereField = 'tcid';
    whereValue = tcid;
  } else {
    return res.json({ status: 'error', message: 'Record CID or PlotID is required' });
  }

  const updateFields = [];
  const updateValues = [];

  if (tcid !== undefined && !usePlotID) {
    // Only include tcid update if not updating by plotid
    updateFields.push('tcid = ?');
    updateValues.push(tcid);
  }

  if (claimant !== undefined) {
    updateFields.push('claimant = ?');
    updateValues.push(claimant);
  }
  if (fodderType !== undefined) {
    updateFields.push('fodderType = ?');
    updateValues.push(fodderType);
  }
  if (fodderArea !== undefined) {
    updateFields.push('fodderArea = ?');
    updateValues.push(fodderArea);
  }
  if (fodderCount !== undefined) {
    updateFields.push('fodderCount = ?');
    updateValues.push(fodderCount);
  }
  if (fodderTcontact !== undefined) {
    updateFields.push('fodderTcontact = ?');
    updateValues.push(fodderTcontact);
  }
  if (fodderTdkacc !== undefined) {
    updateFields.push('fodderTdkacc = ?');
    updateValues.push(fodderTdkacc);
  }

  // Check if there are fields to update
  if (updateFields.length === 0) {
    return res.json({ status: 'error', message: 'No fields to update' });
  }

  // Construct the SQL statement
  const sql = `UPDATE fodder SET ${updateFields.join(', ')} WHERE ${whereField} = ?`;
  const params = [...updateValues, whereValue];

  // Execute the query
  connection.query(sql, params, (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.json({ status: 'error', message: 'Database update error' });
    }
    if (result.affectedRows === 0) {
      return res.json({ status: 'error', message: 'No record updated' });
    }
    res.json({ status: 'success', message: 'Record updated successfully' });
  });
});

app.get('/get-record', (req, res) => {
  const { id, plotid } = req.query;

  let whereClause = '';
  const params = [];

  if (id) {
    whereClause = 'id = ?';
    params.push(id);
  } else if (plotid) {
    whereClause = 'plotid = ?';
    params.push(plotid);
  } else {
    return res.json({ status: 'error', message: 'Provide ID or PlotID' });
  }

  const sql = `SELECT * FROM fodder WHERE ${whereClause}`;
  connection.query(sql, params, (err, rows) => {
    if (err) {
      console.error('Select error:', err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    if (rows.length === 0) {
      return res.json({ status: 'error', message: 'Record not found' });
    }
    res.json({ status: 'success', record: rows[0] });
  });
});


//Fetch Data from 1phasetree
app.post('/fetch-datatree', (req, res) => {
    const { cid, tree_plotid, thram } = req.body;

    if (!cid && !tree_plotid && !thram) {
        return res.status(400).json({ status: 'error', message: 'CID, Plot ID, or Thram is required' });
    }

    let query = 'SELECT CID, ownerName, tree_plotid, landType, tos_area, treeTenantCID, claimant, treeTenantContact, treeTenantDkacc, scannedfileauthletter FROM 1phasetrees WHERE';
    const conditions = [];
    const values = [];

    if (cid) {
        conditions.push('CID = ?');
        values.push(cid);
    }
    if (tree_plotid) {
        conditions.push('tree_plotid = ?');
        values.push(tree_plotid);
    }
    if (thram) {
        conditions.push('thram = ?');
        values.push(thram);
    }

    query += ' ' + conditions.join(' AND ');

    connection.query(query, values, (err, result) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).json({ status: 'error', message: 'Database query error' });
        }

        console.log('Query result:', result);

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'No matching records found' });
        }

        const getTag = (value) => {
            if (value && value.trim() !== '' && value !== 'NA') {
                return value;
            } else {
                return 'N/A';
            }
        }

        res.json({
        status: 'success',
        data: {
            cid: result[0].CID,
            name: result[0].ownerName,
            plots: result.map(row => {
            console.log('scannedfileauthletter:', row.scannedfileauthletter);
            const tagValue = getTag(row.scannedfileauthletter);
            console.log('Assigned tag:', tagValue);
            return {
                tree_plotid: row.tree_plotid,
                landType: row.landType,
                tos_area: row.tos_area,
                treeTenantCID: row.treeTenantCID,
                claimant: row.claimant,
                treeTenantContact: row.treeTenantContact,
                treeTenantDkacc: row.treeTenantDkacc,
                tag: tagValue
            };
            })
        }
        });
    });
});
app.post('/update-tree-info', (req, res) => {
    console.log('Received body:', req.body); 
  const {
    cid,
    plotID,
    thram,
    treeTenantCID,
    claimant,
    treeTenantContact,
    treeTenantDkacc,
    tag
  } = req.body;

  // Check that at least one of the identifiers is provided
  if (!cid && !plotID && !thram) {
    return res.status(400).json({ status: 'error', message: 'Provide CID, Plot ID, or Thram to identify the record' });
  }

  // Build dynamic WHERE clause based on which identifier is provided
  let whereClause = '';
  const values = [];

  if (cid) {
    whereClause = 'cid = ?';
    values.push(cid);
  } else if (plotID) {
    whereClause = 'tree_plotid = ?';
    values.push(plotID);
  } else if (thram) {
    whereClause = 'thram = ?';
    values.push(thram);
  }

  const updateFields = [];
  const updateValues = [];

  if (typeof treeTenantCID !== 'undefined') {
    updateFields.push('treeTenantCID = ?');
    updateValues.push(treeTenantCID);
  }
  if (typeof claimant !== 'undefined') {
    updateFields.push('claimant = ?');
    updateValues.push(claimant);
  }
  if (typeof treeTenantContact !== 'undefined') {
    updateFields.push('treeTenantContact = ?');
    updateValues.push(treeTenantContact);
  }
  if (typeof treeTenantDkacc !== 'undefined') {
    updateFields.push('treeTenantDkacc = ?');
    updateValues.push(treeTenantDkacc);
  }
  if (typeof tag !== 'undefined') {
    updateFields.push('scannedfileauthletter = ?');
    updateValues.push(tag);
  }

  if (updateFields.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  const sql = `
    UPDATE 1phasetrees
    SET ${updateFields.join(', ')}
    WHERE ${whereClause}
  `;

  const allValues = [...updateValues, ...values];

  connection.query(sql, allValues, (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.status(500).json({ status: 'error', message: 'Database update error' });
    }
    if (result.affectedRows === 0) {
      return res.json({ status: 'error', message: 'No matching record found' });
    }
    res.json({ status: 'success' });
  });
});


//Fetch Data from 1phasestructure
app.post('/fetch-datastructure', (req, res) => {
    const { cid, plotid, thram } = req.body;

    // Validate at least one input
    if (!cid && !plotid && !thram) {
        return res.status(400).json({ status: 'error', message: 'CID, Plot ID, or Thram is required' });
    }

    // Build dynamic query
    let query = 'SELECT CID, ownerName, plotid, structureownercid, claimant,structureownercontact, structuredkacc, scannedfileauthletter FROM 1phasestructure WHERE';
    const conditions = [];
    const values = [];

    if (cid) {
        conditions.push('cid = ?');
        values.push(cid);
    }
    if (plotid) {
        conditions.push('plotid = ?');
        values.push(plotid);
    }
    if (thram) {
        conditions.push('thram = ?');
        values.push(thram);
    }

    // Join conditions with 'AND'
    query += ' ' + conditions.join(' AND ');

    connection.query(query, values, (err, result) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).json({ status: 'error', message: 'Database query error' });
        }

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'No matching records found' });
        }

        // Send the first record's owner info and all plots
        res.json({
            status: 'success',
            data: {
                cid: result[0].cid,
                name: result[0].ownerName,
                plots: result.map(row => ({
                    plotid: row.plotid,
                    structureownercid: row.structureownercid,
                    claimant:row.claimant,
                    structureownercontact: row.structureownercontact,
                    structuredkacc: row.structuredkacc,
                    tab: row.scannedfileauthletter
                    
                }))
            }
        });
    });
});
app.post('/update-structure-info', (req, res) => {
  console.log('Received body:', req.body);

  const {
    cid,
    plotID,
    thram,
    structureownercid,
    claimant,
    structureownercontact,
    structuredkacc,
    scannedfileauthletter
  } = req.body;

  // Validate presence of at least one identifier
  if (
    (!cid || typeof cid !== 'string' || cid.trim() === '') &&
    (!plotID || typeof plotID !== 'string' || plotID.trim() === '') &&
    (!thram || typeof thram !== 'string' || thram.trim() === '')
  ) {
    return res.status(400).json({ status: 'error', message: 'Provide CID, Plot ID, or Thram to identify the record' });
  }

  // Build WHERE clause
  //   let whereClause = '';
  //   const values = [];

  // For example:
    const whereClause = 'cid = ?'; // or 'plotid = ?' or 'thram = ?'
    const values = [cid]; // or plotID, thram


  if (cid && typeof cid === 'string' && cid.trim() !== '') {
    whereClause = 'cid = ?';
    values.push(cid);
  } else if (plotID && typeof plotID === 'string' && plotID.trim() !== '') {
    whereClause = 'plotid = ?';
    values.push(plotID);
  } else if (thram && typeof thram === 'string' && thram.trim() !== '') {
    whereClause = 'thram = ?';
    values.push(thram);
  }

  // Collect fields to update
  const updateFields = [];
  const updateValues = [];

  if (typeof structureownercid !== 'undefined') {
    updateFields.push('structureownercid = ?');
    updateValues.push(structureownercid);
  }
  if (typeof claimant !== 'undefined') {
    updateFields.push('claimant = ?');
    updateValues.push(claimant);
  }
  if (typeof structureownercontact !== 'undefined') {
    updateFields.push('structureownercontact = ?');
    updateValues.push(structureownercontact);
  }
  if (typeof structuredkacc !== 'undefined') {
    updateFields.push('structuredkacc = ?');
    updateValues.push(structuredkacc);
  }
  if (typeof scannedfileauthletter !== 'undefined') {
    updateFields.push('scannedfileauthletter = ?');
    updateValues.push(scannedfileauthletter);
  }

  if (updateFields.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  const sql = `
    UPDATE 1phasestructure
    SET ${updateFields.join(', ')}
    WHERE ${whereClause}
  `;

  const allValues = [...updateValues, ...values];

  console.log('SQL:', sql);
  console.log('Values:', allValues);

  connection.query(sql, allValues, (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.status(500).json({ status: 'error', message: 'Database update error' });
    }
    console.log('Result:', result);
    if (result.affectedRows === 0) {
      return res.json({ status: 'error', message: 'No matching record found' });
    }
    res.json({ status: 'success' });
  });
});

//Fetch Data from 1phaseTenant
app.post('/fetch-datatenant', (req, res) => {
    const { cid, plotid, thram } = req.body;

    // Validate at least one input
    if (!cid && !plotid && !thram) {
        return res.status(400).json({ status: 'error', message: 'CID, Plot ID, or Thram is required' });
    }

    // Build dynamic query
    let query = 'SELECT cid, name, contact, dkaccount FROM tenant WHERE';
    const conditions = [];
    const values = [];

    if (cid) {
        conditions.push('cid = ?');
        values.push(cid);
    }
    if (plotid) {
        conditions.push('plotid = ?');
        values.push(plotid);
    }
    if (thram) {
        conditions.push('thram = ?');
        values.push(thram);
    }

    // Join conditions with 'AND'
    query += ' ' + conditions.join(' AND ');

    connection.query(query, values, (err, result) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).json({ status: 'error', message: 'Database query error' });
        }

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'No matching records found' });
        }

        // Send the first record's owner info and all plots
        res.json({
            status: 'success',
            data: {
                cid: result[0].CID,
                name: result[0].Name,
                plots: result.map(row => ({
                    cid: row.cid,
                    ContactNo: row.ContactNo,
                    DKAccountNumber: row.DKAccountNumber
                }))
            }
        });
    });
});

app.post('/update-tenant-info', (req, res) => {
  console.log('Received body:', req.body); 
  const {
    CID,
    Name,
    ContactNo,
    DKAccountNumber
  } = req.body;

  // Check that at least one of the identifiers is provided and valid
  if (
    !cid || typeof cid !== 'string' || cid.trim() === ''
  ) {
    if (
      !plotID || typeof plotID !== 'string' || plotID.trim() === ''
    ) {
      if (
        !thram || typeof thram !== 'string' || thram.trim() === ''
      ) {
        return res.status(400).json({ status: 'error', message: 'Provide CID, Plot ID, or Thram to identify the record' });
      }
    }
  }

  // Build dynamic WHERE clause based on which identifier is valid
  let whereClause = '';
  const values = [];

  if (cid && typeof cid === 'string' && cid.trim() !== '') {
    whereClause = 'cid = ?';
    values.push(cid);
  } else if (plotID && typeof plotID === 'string' && plotID.trim() !== '') {
    whereClause = 'plotid = ?';
    values.push(plotID);
  } else if (thram && typeof thram === 'string' && thram.trim() !== '') {
    whereClause = 'thram = ?';
    values.push(thram);
  }

  // Collect fields to update
  const updateFields = [];
  const updateValues = [];

  if (typeof cid !== 'undefined') {
    updateFields.push('cid = ?');
    updateValues.push(cid);
  }
  if (typeof ContactNo !== 'undefined') {
    updateFields.push('ContactNo = ?');
    updateValues.push(ContactNo);
  }
  if (typeof DKAccountNumber !== 'undefined') {
    updateFields.push('DKAccountNumber = ?');
    updateValues.push(DKAccountNuber);
  }

  if (updateFields.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  const sql = `
    UPDATE InterimDomicileTenant
    SET ${updateFields.join(', ')}
    WHERE ${whereClause}
  `;

  const allValues = [...updateValues, ...values];

  connection.query(sql, allValues, (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.status(500).json({ status: 'error', message: 'Database update error' });
    }
    if (result.affectedRows === 0) {
      return res.json({ status: 'error', message: 'No matching record found' });
    }
    res.json({ status: 'success' });
  });
});


//Fetch data
app.post('/fetch-data', (req, res) => {
    const { cid } = req.body;
    
    if (!cid) return res.status(400).json({ status: 'error', message: 'CID is required' });
    
    const query = 'SELECT * FROM GMCMasterData WHERE owner_cid = ?';
    connection.query(query, [cid], (err, result) => {
        if (err) {
            console.error("Database query error:", err);  // ✅ Logs the actual error
            return res.status(500).json({ status: 'error', message: 'Database query error' });
        }

        if (result.length === 0) return res.status(404).json({ status: 'error', message: 'CID not found' });
        console.log(result);
        res.json({
            status: 'success',
            data: {
                cid: result[0].owner_cid,
                name: result[0].ownerName,
                plots: result.map(row => ({
                    plotID: row.PlotID,
                    landType: row.landType,
                    tos_area: row.tos_area
                   // plot_name_dzongkha: row.plot_name_dzongkha
                }))
            }
        });
    });
});


//---------------------------------------------------------------
// Route to fetch user data from tables by PlotID
//---------------------------------------------------------------
app.post('/fetch-data1', async (req, res) => {
    const { plotid } = req.body;

    if (!plotid) return res.status(400).json({ status: 'error', message: 'PlotID is required' });

    const query = 'SELECT * FROM structure WHERE plotid = ?';
    try {
        const [result] = await connection.promise().query(query, [plotid]);

        if (result.length === 0) return res.status(404).json({ status: 'error', message: 'PlotID not found' });

        console.log(result); // Log the raw result for debugging
        // Return the result as an array in 'data'
        res.json({
            status: 'success',
            data: result // Simply return the entire result array
        });
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).json({ status: 'error', message: 'Database query error' });
    }
});

// Endpoint to get all structures (Assuming structureData is globally defined or fetched)
// If structureData is not globally defined, you need to fetch it here
// Example:
/*
let structureData = []; // Define globally or fetch

app.get('/structures', async (req, res) => {
    try {
        const [rows] = await connection.promise().query('SELECT * FROM structure');
        structureData = rows; // Update global data or just return
        res.json(rows);
    } catch (err) {
        console.error("Database query error:", err);
        res.status(500).json({ status: 'error', message: 'Database query error' });
    }
});
*/
// If structureData is not globally defined, remove this endpoint or implement fetching
// For now, commenting out if structureData is not defined
/*
app.get('/structures', (req, res) => {
    res.json(structureData);
});
*/

//------------------------------
// Endpoint to update structure
//------------------------------
app.put('/update-structure/:id', async (req, res) => {
    const sid = req.params.id;
    const { plotid, dk,contact,loc,structurename, sdes, structuretype, photo, enu } = req.body;

    const sql = `UPDATE structure SET plotid=?,dkaccount=?,contact=?,loc=?, structureNameId=?, structureDescription=?, structureTypeId=?, photopath=?, enumerator=? WHERE structureId=?`;

    try {
        const [results] = await connection.promise().query(sql, [plotid, dk,contact,loc,parseInt(structurename), sdes, parseInt(structuretype), photo, enu, parseInt(sid)]);

        if (results.affectedRows > 0) {
            return res.json({ status: 'success', message: 'Structure updated!' });
        } else {
            return res.status(404).json({ status: 'error', message: 'Structure not found!' });
        }
    } catch (error) {
        console.error('Error updating structure:', error);
        return res.status(500).json({ status: 'error', message: 'Failed to update structure.' });
    }
});

//---------------------------------------------------------------
// Route to search generalHH data
//---------------------------------------------------------------
app.post('/searchgeneral-data', async (req, res) => {
    const { cid } = req.body;

    if (!cid) {
        return res.status(400).json({ status: 'error', message: 'CID is required' });
    }
    // Query to fetch data based on CID
    const query = 'SELECT * FROM generalhouseholdinfo WHERE cid = ?';
    try {
        const [result] = await connection.promise().query(query, [cid]);

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'CID not found' });
        }
        // Respond with the data
        res.json({
            status: 'success',
            data: result[0] // Assuming you expect one row per CID
        });
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).json({ status: 'error', message: 'Database query error' });
    }
});
//---------------------------------------------------------------
// Route to submit data for General HOuseHold Info
//---------------------------------------------------------------
app.post('/submit-general-household', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload

    const { cid, ownerName, plotID, contact, altpl, dzongkhagPreference, rssamepl, dzongkhagPreference1, rentsup, transsup, studentaff, wetdry, conzone, team } = req.body;
    console.log("Parsed Values:", cid, ownerName, plotID, contact, altpl, dzongkhagPreference, rssamepl, dzongkhagPreference1, rentsup, transsup, studentaff, wetdry, conzone, team);

    const query = `INSERT INTO generalhouseholdinfo (cid, name, plotid,contact, alternativeplace, altdzongkhag,
        acceptsamenesettle, resetdz, rentalincomesuport, transportationasit, studentsaffected, landawarewetdryland, constructionzone, groupNo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [cid, ownerName, plotID, contact, altpl, dzongkhagPreference, rssamepl, dzongkhagPreference1, rentsup, transsup, studentaff, wetdry, conzone, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        // Check for duplicate entry error specifically if your DB supports it
        if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
             return res.status(409).json({ status: 'error', message: 'Duplicate data already exists for this CID.', error: err.message });
        }
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});


//---------------------------------------------------------------
// Route to search compensation data
//---------------------------------------------------------------
app.post('/searchcompensation-data', async (req, res) => {
    const { plotid } = req.body;

    if (!plotid) {
        return res.status(400).json({ status: 'error', message: 'PlotID is required' });
    }
    // Query to fetch data based on PlotID
    const query = 'SELECT * FROM compensation WHERE plotid = ?';
    try {
        const [result] = await connection.promise().query(query, [plotid]);

        if (result.length === 0) {
            return res.status(404).json({ status: 'error', message: 'PlotID not found' });
        }
        // Respond with the data
        res.json({
            status: 'success',
            data: result[0] // Assuming you expect one row per PlotID
        });
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).json({ status: 'error', message: 'Database query error' });
    }
});

//---------------------------------------------------------------
// Route to submit data for compensation
//---------------------------------------------------------------
app.post('/submit-compensation', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload
    const { plotID, ct, hybridoption, doul, dzongkhagPreference, subAd, entirepor, team } = req.body;
    console.log("Parsed Values:", plotID, ct, hybridoption, doul, dzongkhagPreference, subAd, entirepor, team);

    const query = `INSERT INTO compensation (plotid, compensationtype,hybridoption ,douldz,ifyesdz,subajacentlandotherdz, entireportion, groupNo) VALUES (?, ?, ?, ?, ?,? ,?,?)`;

    const values = [plotID, ct, hybridoption, doul, dzongkhagPreference, subAd, entirepor, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
         if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
             return res.status(409).json({ status: 'error', message: 'Duplicate data already exists for this Plot ID.', error: err.message });
        }
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});

//---------------------------------------------------------------
// Route to search tenant data
//---------------------------------------------------------------
app.post('/searchtenant-data', async (req, res) => {
    const { cid } = req.body;

    if (!cid) {
        return res.status(400).json({ status: 'error', message: 'CID is required' });
    }

    //console.log(`Received CID: ${cid}`);

    const query = 'SELECT * FROM tenant WHERE cid = ?';

    try {
        const [result] = await connection.promise().query(query, [cid]); // Using promise with mysql2

        if (result.length === 0) {
            console.log('No results found for CID:', cid);
            return res.status(404).json({ status: 'error', message: 'CID not found' });
        }

        console.log("Query Result:", result);

        return res.json({
            status: 'success',
            data: result[0] // Assuming you expect one row per CID
        });
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).json({ status: 'error', message: 'Database query error' });
    }
});


//---------------------------------------------------------------
// Route to submit data for tenant Info
//---------------------------------------------------------------
app.post('/submit-tenant', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload

    const { cid, name, plotID, contact, dkaccount,altpl, dzongkhagPreference, rssamepl, rentsup, transsup, nopeople, studentaff, agincome, liveincome, busincome, rentingyear, monthlyrent,enumerator, enumeratorC ,team } = req.body;
    console.log("Parsed Values:", cid, name, plotID,dkaccount, contact, altpl, dzongkhagPreference, rssamepl, rentsup, transsup, nopeople, studentaff, agincome, liveincome, busincome, rentingyear, monthlyrent,enumerator, enumeratorC, team);

    const query = `INSERT INTO tenant (cid, name, plotid, contact, dkaccount, alternativeplace, alternativedz,
        settlementsamearea, rentalsupport,transsuppot, nopeopleliving, studentaffected, agricultureincome, livestockincome, businessincome, rentingyear, monthlyrent,enumerator, enumeratorC,groupNo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?, ?, ?, ?,?,?,?)`;

    const values = [cid, name, plotID, contact,dkaccount, altpl, dzongkhagPreference, rssamepl, rentsup, transsup, nopeople, studentaff, agincome, liveincome, busincome, rentingyear, monthlyrent, enumerator, enumeratorC,team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
         if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
             return res.status(409).json({ status: 'error', message: 'Duplicate data already exists for this CID.', error: err.message });
        }
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});
//---------------------------------------------------------------
// Route to submit data for Land Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbland', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload

    const { plotID, fallow, road, water, soil, topo, value, busi, landact, othercrops, year, emp, busiin, owntenant, cid, team } = req.body;
    console.log("Parsed Values:", plotID, fallow, road, water, soil, topo, value, busi, landact, othercrops, year, emp, busiin, owntenant, cid, team);

    const query = `INSERT INTO land (plotid, fallow, roadDist,
        accessWater, soilStability, topograhy, anyValue, buisnessActivity, landActivity, cropOther, activityYear, employeeCount, businessIncome, businessOwnerTenant, businessTenantCID, GroupNO
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [plotID, fallow, road, water, soil, topo, value, busi, landact, othercrops, year, emp, busiin, owntenant, cid, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
         if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
             return res.status(409).json({ status: 'error', message: 'Duplicate data already exists for this Plot ID.', error: err.message });
        }
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});


//---------------------------------------------------------------
// Route to submit data for Crops Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbcrops', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload

    const { plotID, croptype, cropo, areacul, annualincome, ot, tcid,tcontact,tdkacc, avpro, pro, rate, amt, team } = req.body;
    console.log("Parsed Values:", plotID, croptype, cropo, areacul, annualincome, ot, tcid,tcontact,tdkacc, avpro, pro, rate, amt, team);

    const query = `INSERT INTO crops (plotid, cropType, othercrop,
        cropArea, cropIncome, cropOwnerTenant, cropTenantCID,cropTenantcontact,cropTenantdkacc, averageproduction, production, rate, amount, GroupNO
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?,?)`;

    const values = [plotID, croptype, cropo, areacul, annualincome, ot, tcid,tcontact,tdkacc, avpro, pro, rate, amt, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});
//Api for cropsrate
  app.get('/api/crops', async (req, res) => {
    const query = 'SELECT id, name, ProductionperAcreTree, Costofproductionperkg FROM cropstyperate;'
    try {
        const [results] = await connection.promise().query(query);
        res.json(results);
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: 'Database query error' }); // Return error as JSON
    }
});

//***********************************************************/
//1 Phase Crops Modules
//***********************************************************/
// Endpoint to get crops details for a specific CID
app.get('/fetch-cropsdetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,landType, CropTenantCID, contact, dkaccount FROM `1phasecrops` WHERE CID = ?',
        //fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType ,benificiary FROM `1phasefodder` WHERE CID = ?',
        //fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
        //livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType, benificiary FROM `1phaselivestock` WHERE owner_cid = ?',
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost, benificiary FROM `1phasestructure` WHERE CID = ?',
        //trees: 'SELECT CID, ownerName, tree_plotid,TreeCount,tree_cost,benificiary FROM `1phasetrees` WHERE CID = ?'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key], [cid]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error); // Log error details
            throw error; // Re-throw the error to be caught by Promise.all's catch
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching 1Phase data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});

//update and upload crops
// Set up multer storage
// Your route to handle updating crop CID with file uploads
// Create upload directory if it doesn't exist
const uploadPath = 'uploads/crops/';
fs.mkdirSync(uploadPath, { recursive: true });

// Configure multer storage
const storage1 = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const cid = req.body.cid;
    const ext = path.extname(file.originalname);
    let filename = '';

    // if (file.fieldname === 'scannedDoc1') {
    //   filename = `${cid}_auth_letter${ext}`;
    // } else if (file.fieldname === 'scannedDoc2') {
    //   filename = `${cid}_affidavit${ext}`;
    // } else {
    //   filename = `${cid}_unknown${ext}`;
    // }

    cb(null, filename);
  }
});

// Initialize multer upload before route
const upload1 = multer({ storage: storage1 });

// Your route to handle updating crop CID with file uploads
app.post('/update-crop-cid', upload1.fields([
  { name: 'scannedDoc1', maxCount: 1 },
  { name: 'scannedDoc2', maxCount: 1 }
]), (req, res) => {
  const { cid, CropsTenantCID, CropsTenantContact, CropsTenantDkacc } = req.body;
  const files = req.files;

  const filePaths = {};
  if (files['scannedDoc1']) {
    filePaths.authLetter = files['scannedDoc1'][0].path;
  }
  if (files['scannedDoc2']) {
    filePaths.affidavit = files['scannedDoc2'][0].path;
  }

  const sql = `
    UPDATE 1phasecrops
    SET CropTenantCID=?, contact=?, dkaccount=?, scannedfileauthletter=?, scannedfileAff=?
    WHERE cid=?
  `;
  const params = [
    CropsTenantCID,
    CropsTenantContact,
    CropsTenantDkacc,
    filePaths.authLetter || null,
    filePaths.affidavit || null,
    cid
  ];

  connection.query(sql, params, (err, results) => {
    if (err) {
      console.error('DB error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: 'CID not found' });
    }
    res.json({ message: 'Record updated successfully' });
  });
});



//update fruits
// app.post('/update-fruit-cid', (req, res) => {
//     const { cid, FruitTenantCID, FruitTenantContact, FruitTenantDkacc } = req.body;

//     if (!cid) {
//         return res.status(400).json({ error: 'CID is required' });
//     }

//     const sql = `
//         UPDATE 1phasefruits
//         SET FruitTenantCID=?, FruitTenantContact=?, fruitTenantDkacc=?, scannedfileauthletter=?,scannedfileAff=? 
//         WHERE cid=?
//     `;

//     connection.query(sql, [FruitTenantCID, FruitTenantContact, FruitTenantDkacc, cid], (err, results) => {
//         if (err) {
//             console.error('Database error:', err);
//             return res.status(500).json({ error: 'Database error' });
//         }

//         if (results.affectedRows === 0) {
//             return res.status(404).json({ error: 'CID not found' });
//         }

//         res.json({ message: 'Record updated successfully' });
//     });
// });
const uploadPath2 = 'uploads/fruits/';
fs.mkdirSync(uploadPath2, { recursive: true });

// Configure multer storage
const storage3 = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath1);
  },
  filename: (req, file, cb) => {
    const cid = req.body.cid;
    const ext = path.extname(file.originalname);
    let filename = '';

    // if (file.fieldname === 'scannedDoc1') {
    //   filename = `${cid}_auth_letter${ext}`;
    // } else if (file.fieldname === 'scannedDoc2') {
    //   filename = `${cid}_affidavit${ext}`;
    // } else {
    //   filename = `${cid}_unknown${ext}`;
    // }

    cb(null, filename);
  }
});

// Initialize multer upload before route
const upload3 = multer({ storage: storage3 });
//const multer = require('multer');
//const upload3 = multer({ dest: 'uploads/' }); // configure storage as needed

app.post('/update-fruits-cid', upload3.fields([
  { name: 'scannedDoc1', maxCount: 1 },
  { name: 'scannedDoc2', maxCount: 1 }
]), (req, res) => {
  console.log('req.files:', req.files); // debug
  console.log('req.body:', req.body);   // debug

  const { 
    cid, 
    FruitTenantCID, 
    FruitTenantContact, 
    FruitTenantDkacc 
  } = req.body;

  const files = req.files;

  const filePaths = {};
  if (files['scannedDoc1']) {
    // Save the file path
    filePaths.authLetter = files['scannedDoc1'][0].path;
  }
  if (files['scannedDoc2']) {
    filePaths.affidavit = files['scannedDoc2'][0].path;
  }

  const sql = `
    UPDATE 1phasefruits
    SET fruitTenantcid=?, fruitTenantcontact=?, fruitTenantdkacc=?, scannedfileauthletter=?, scannedfileAff=?
    WHERE cid=?
  `;
  const params = [
    FruitTenantCID,
    FruitTenantContact,
    FruitTenantDkacc,
    filePaths.authLetter || null,
    filePaths.affidavit || null,
    cid
  ];

  connection.query(sql, params, (err, results) => {
    if (err) {
      console.error('DB error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: 'CID not found' });
    }
    res.json({ message: 'Record updated successfully' });
  });
});



//---------------------------------------------------------------
// Route to get lastest data entered
//---------------------------------------------------------------
app.get('/get-latest-table-data', (req, res) => {
    const query = 'SELECT plotID, fruitType, fruitYear FROM fruits';

    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('Error fetching data:', err);
            res.status(500).json({ error: 'Failed to fetch data' });
            return;
        }
        res.json(rows);
    });
});

//---------------------------------------------------------------
// Route to check duplicate entry
//---------------------------------------------------------------
app.post('/check-duplicate-fruit', (req, res) => {
  console.log('Received req.body:', req.body);
  
  const { plotID, fruitname, age } = req.body;

  console.log('Parsed Values:', plotID, fruitname, age);

  if (!plotID || !fruitname || !age) {
    return res.status(400).json({ exists: false, message: 'Missing required fields' });
  }

  const query = `
    SELECT COUNT(*) AS count FROM fruits
    WHERE plotid = ? AND fruitType = ? AND fruitYear = ?
  `;

  connection.query(query, [plotID, fruitname, age], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ exists: false, message: 'Database error' });
    }

    const count = results[0].count;

    if (count > 1) {
      // More than one record found -> duplicate
      return res.json({ duplicate: true });
    } else {
      // Zero or one record -> not a duplicate
      return res.json({ duplicate: false });
    }
  });
});

//---------------------------------------------------------------
// Route to submit data for Fruits Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbfruits', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload

    const { plotID, fruitname, fruito, fcount, mf, age, fbearing, annualincome, ot, tcid, claimant,tcontact, odk,tdkacc, rate, amt, enumerator, enumeratorC, team, aoi } = req.body;
    console.log("Parsed Values:", plotID, fruitname, fruito, fcount, mf, age, fbearing, annualincome, ot, tcid, claimant,tcontact, odk,tdkacc, rate, amt,enumerator, enumeratorC, team, aoi);

    const query = `INSERT INTO fruits (plotid, fruitType, fruitOther,totcountFruit, initSupportFruits, fruitYear,
        fruitbearingCount, fruitIncome, friutOwnerTenant,fruitTenantCID,claimant,fruitTenantcontact,fruitOwnerDkAcct,fruitTenantDkAcct, Rate, Amount ,enumerator, enumcontact,GroupNO, AoI) VALUES (?,?,?,?,?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?,?)`;

    const values = [plotID, fruitname, fruito, fcount, mf, age, fbearing, annualincome, ot, tcid, claimant,tcontact, odk,tdkacc, rate, amt,enumerator, enumeratorC, team, aoi];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});


//---------------------------------------------------------------
// Route to submit data for New Fruits Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbfruitsnew', async (req, res) => {
  console.log("Received Data:", req.body); // Log the request payload

  // Access the array of data objects
  const dataArray = req.body.data;
  
  if (!Array.isArray(dataArray)) {
    return res.status(400).json({ status: 'error', message: 'Invalid data format' });
  }

  for (const item of dataArray) {
    const {
      plotID,
      fruitsnameID,
      mfs,
      ages,
      amount,
      cidclaimant,
      claimant,
      contact,
      dk,
      enumerator,
      enumecontact,
      groupNo,
      aoI
    } = item;

    // Validate ages array
    if (!Array.isArray(ages) || ages.length !== 6) {
      return res.status(400).json({ status: 'error', message: 'Ages array is invalid in one of the entries' });
    }

    const query = `INSERT INTO fruitsNew (
      plotid, fruitType, initSupportFruits, yr0, yr1, yr2, yr3, yr4, yr5, amount,
      cid, claimant, contact, dk, enumerator, enumcontact, groupno, AoI
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [
      plotID,
      fruitsnameID,
      mfs,
      ages[0], // yr0
      ages[1], // yr1
      ages[2], // yr2
      ages[3], // yr3
      ages[4], // yr4
      ages[5], // yr5
      amount,
      cidclaimant,
      claimant,
      contact,
      dk,
      enumerator,
      enumecontact,
      groupNo,
      aoI
    ];

    console.log("Executing Query with Values:", values);

    try {
      const [results] = await connection.promise().query(query, values);
    } catch (err) {
      console.error("Database Insert Error:", err);
      return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
  }

  return res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
});
// app.post('/submit-pbfruits', async (req, res) => {
//     console.log('Received Data:', req.body);

//     const { mainData, fruits } = req.body;

//     // Validate input
//     if (!fruits || !Array.isArray(fruits) || fruits.length === 0) {
//         return res.status(400).json({ status: 'error', message: 'No fruit data provided' });
//     }
//     if (!mainData || !mainData.plotID) {
//         return res.status(400).json({ status: 'error', message: 'Missing plotID in mainData' });
//     }

//     const connectionPromise = connection.promise();

//     try {
//         // Loop through each fruit object and insert into database
//         for (const fruit of fruits) {
//             const {
//                 fruitName,
//                 age,
//                 rate,
//                 amount,
//                 claimant
//             } = fruit;

//             const query = `INSERT INTO fruits (
//                 plotid, fruitType, fruitOther, totcountFruit, initSupportFruits, fruitYear,
//                 fruitbearingCount, fruitIncome, friutOwnerTenant, fruitTenantCID, claimant,
//                 fruitTenantcontact, fruitOwnerDkAcct, fruitTenantDkAcct, Rate, Amount ,enumerator, enumcontact, GroupNO
//             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

//             const values = [
//                 mainData.plotID,          // plotID
//                 fruitName,                // fruitType
//                 '',                       // fruitOther (if any)
//                 '',                       // totcountFruit
//                 '',                       // initSupportFruits
//                 age,                      // fruitYear
//                 '',                       // fruitbearingCount
//                 '',                       // fruitIncome
//                 '',                       // owner/tenant
//                 mainData.tcid || '',      // CID (from mainData)
//                 claimant || '',           // claimant
//                 mainData.tcontact || '', // contact
//                 mainData.tdkacc || '',   // owner/tenant DK account
//                 '',                       // tenant DK account
//                 rate,                     // Rate
//                 amount,                   // Amount
//                 mainData.enumerator || '', // enumerator
//                 mainData.enumeratorC || '', // enumerator contact
//                 mainData.team || ''        // GroupNO
//             ];

//             await connectionPromise.query(query, values);
//         }

//         res.status(200).json({ status: 'success', message: 'All fruit entries inserted successfully' });
//     } catch (err) {
//         console.error('DB Insert error:', err);
//         res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
//     }
// });



//---------------------------------------------------------------
// Route to submit data for Livestock Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pblivestock', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload
    const { plotID, livestockt, g, ccount, mcount, stcount, ncount, acount, tcount, annualincome, ot, tcid,tcontact,tdkacc, rate, amt1, amt2, amt3, amt4, amt5, gamt, team } = req.body;
    console.log("Parsed Values:", plotID, livestockt, g, ccount, mcount, stcount, ncount, acount, tcount, annualincome, ot, tcid,tcontact,tdkacc, rate, amt1, amt2, amt3, amt4, amt5, gamt, team);

    const query = `INSERT INTO livestock (plotid, livestockType,initSupportLivestock, cafecount, milchdrycount, sterilebullcount, newborncount, adultcount,livestockCount, livestockIncome, livestockOwnerTenant,livestockTenantCID,livestockTenantContact,livestockTenantdkacc, Rate, cafeamt, milchdramt, sterilebullamt,newbornamt,adultamt,gamount, GroupNO
    ) VALUES (?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?, ?,?,?,?,?,?,?)`;

    const values = [plotID, livestockt, g, ccount, mcount, stcount, ncount, acount, tcount, annualincome, ot,tcid,tcontact,tdkacc, rate, amt1, amt2, amt3, amt4, amt5, gamt, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});


//***********************************************************/
//1 Phase livestock Modules
//***********************************************************/
// Endpoint to get livestock details for a specific CID
app.get('/fetch-livestockdetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, CropTenantCID, contact, dkaccount FROM `1phasecrops` WHERE CID = ?',
        //fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType ,benificiary FROM `1phasefodder` WHERE CID = ?',
        //fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
        livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,landType, livestockTenantCID, livestockcontact, livestockdkacc FROM `1phaselivestock` WHERE owner_cid = ?',
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost, benificiary FROM `1phasestructure` WHERE CID = ?',
        //trees: 'SELECT CID, ownerName, tree_plotid,TreeCount,tree_cost,benificiary FROM `1phasetrees` WHERE CID = ?'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key], [cid]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error); // Log error details
            throw error; // Re-throw the error to be caught by Promise.all's catch
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching 1Phase data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});

//update Livestock
// app.post('/update-livestock-cid', (req, res) => {
//     let { cid, livestockTenantCID, livestockTenantContact, livestockTenantDkacc } = req.body;

//     if (!cid) {
//         return res.status(400).json({ error: 'CID is required' });
//     }

//     // Convert empty strings to null
//     livestockTenantCID = livestockTenantCID === '' ? null : livestockTenantCID;
//     livestockTenantContact = livestockTenantContact === '' ? null : livestockTenantContact;
//     livestockTenantDkacc = livestockTenantDkacc === '' ? null : livestockTenantDkacc;

//     // console.log('Updating record:', {
//     //     cid,
//     //     livestockTenantCID,
//     //     livestockTenantContact,
//     //     livestockTenantDkacc
//     // });

//     const sql = `
//         UPDATE 1phaselivestock
//         SET livestockTenantCID=?, livestockcontact=?, livestockdkacc=?
//         WHERE cid=?
//     `;

//     connection.query(sql, [livestockTenantCID, livestockTenantContact, livestockTenantDkacc, cid], (err, results) => {
//         if (err) {
//             console.error('Database error:', err);
//             return res.status(500).json({ error: 'Database error' });
//         }

//         console.log('Update results:', results);
//         if (results.affectedRows === 0) {
//             return res.status(404).json({ error: 'CID not found or no change' });
//         }

//         res.json({ message: 'Record updated successfully' });
//     });
// });

const uploadPath3 = 'uploads/livestock/';
fs.mkdirSync(uploadPath3, { recursive: true });

// Configure multer storage
const storage4 = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath3);
  },
  filename: (req, file, cb) => {
    const cid = req.body.cid;
    const ext = path.extname(file.originalname);
    let filename = '';

    // if (file.fieldname === 'scannedDoc1') {
    //   filename = `${cid}_auth_letter${ext}`;
    // } else if (file.fieldname === 'scannedDoc2') {
    //   filename = `${cid}_affidavit${ext}`;
    // } else {
    //   filename = `${cid}_unknown${ext}`;
    // }

    cb(null, filename);
  }
});
const upload4 = multer({ storage: storage4 });
//const multer = require('multer');
//const upload3 = multer({ dest: 'uploads/' }); // configure storage as needed

app.post('/update-livestock-cid', upload4.fields([
  { name: 'scannedDoc1', maxCount: 1 },
  { name: 'scannedDoc2', maxCount: 1 }
]), (req, res) => {
  console.log('req.files:', req.files); // debug
  console.log('req.body:', req.body);   // debug

  const { 
    cid, 
    livestockTenantCID, 
    livestockTenantContact, 
    livestockTenantDkacc 
  } = req.body;

  const files = req.files;

  const filePaths = {};
  if (files['scannedDoc1']) {
    // Save the file path
    filePaths.authLetter = files['scannedDoc1'][0].path;
  }
  if (files['scannedDoc2']) {
    filePaths.affidavit = files['scannedDoc2'][0].path;
  }

  const sql = `
    UPDATE 1phaselivestock
    SET livestockTenantCID=?, livestockcontact=?, livestockdkacc=?, scannedfileauthletter=?, scannedfileAff=?
    WHERE cid=?
  `;
  const params = [
    livestockTenantCID,
    livestockTenantContact,
    livestockTenantDkacc,
    filePaths.authLetter || null,
    filePaths.affidavit || null,
    cid
  ];

  connection.query(sql, params, (err, results) => {
    if (err) {
      console.error('DB error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: 'CID not found' });
    }
    res.json({ message: 'Record updated successfully' });
  });
});

// Define your common name mapping above the endpoints
const commonNameMapping = {

    '1': 'Gulmohar',
    '2': 'Eucalyptus',
    '3': 'Agur',
    '4': 'Amaroo',
    '5': 'Red Sander',
    '6': 'Mulberry',
    '7': 'Khamari',
    '8': 'Dhupi',
    '9': 'Harra',
    '10': 'Dabdabey',
    '11': 'Champ',
    '12': 'Kutmero',
    '13': 'Neem',
    '14': 'Japan pine'
    // Add additional mappings as required
};

// Your route for getting the scientific name
// app.post('/get-scientific-name', async (req, res) => {
//     const { commonNameId } = req.body;

//     if (!commonNameId || !commonNameMapping[commonNameId]) {
//         return res.status(400).json({ status: 'error', message: 'Valid common name ID is required' });
//     }

//     const commonName = commonNameMapping[commonNameId];
//     const query = 'SELECT treeScientific FROM treetype WHERE treesLocalCommon = ?';

//     try {
//         const [results] = await connection.promise().query(query, [commonName]);

//         if (results.length === 0) {
//             return res.status(404).json({ status: 'error', message: 'Scientific name not found' });
//         }

//         res.json({
//             status: 'success',
//             scientific_name: results[0].treeScientific
//         });
//     } catch (err) {
//         console.error("Database query error:", err);
//         return res.status(500).json({ status: 'error', message: 'Database query error' });
//     }
// });
app.post('/get-scientific-name', async (req, res) => {
  const { commonNameId } = req.body;

  try {
    const [rows] = await connection.promise().query(
      'SELECT treeScientific FROM treetype WHERE id = ?', [commonNameId]
    );

    if (rows.length === 0) {
      return res.json({ status: 'error', message: 'Scientific name not found' });
    }

    return res.json({ status: 'success', treeScientific: rows[0].treeScientific});
  } catch (error) {
    console.error("Error fetching scientific name:", error);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});

//---------------------------------------------------------------
// Route to submit data for Trees Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbtrees', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload
    const {
      plotID,
      treet,
      treet1,
      timbercat, // Note: matching frontend's key
      timber,
      dbh,
      vol,
      notrees,
      tottreev,
      tottreect,
      tottree40,
      trate,
      tamt,
      sapcount,
      saprate,
      sapamt,
      polcount,
      pdbh,
      pvol,
      polv1,
      polv2,
      polrate,
      polamt,
      gtotal,
      ot,
      tcid,
      claimant,
      tcontact,
      tdkacc,
      enumerator,
      enumeratorC,
      team,
      aoi
    } = req.body;
  
    // Handle multiple timber categories
    const timbercateStr = Array.isArray(timbercat) ? timbercat.join(',') : timbercat;
  

const values = [
  plotID,
  treet,
  treet1,
  timbercateStr,
  timber,
  dbh,
  vol,
  notrees,
  tottreev,
  tottreect,
  tottree40,
  trate,
  tamt,
  sapcount,
  saprate,
  sapamt,
  polcount,
  pdbh,
  pvol,
  polv1,
  polv2,
  polrate,
  polamt,
  gtotal,
  ot,
  tcid,
  claimant,
  tcontact,
  tdkacc,
  enumerator,
  enumeratorC,
  team,
  aoi
];

    const query = `
      INSERT INTO trees (
        plotid, 
        treesLocalCommon,
        treeScientific,
        timbercate,
        timberClass,
        treedhb,
        treevolume,
        treeNo,
        treeTotalVolumeM,
        treeVolCft,
        tree40recovery,
        treerate,
        treeamt,
        saplingCount,
        saplingRate,
        saplingAmt,
        polesCount,
        polesdbh,
        pvol,
        polesVolm,
        polesVolcft,
        polesRate,
        polesAmt,
        GrandTotalAmount,
        treeOwnerTenant,
        treeTenantcid,
        claimant,
        treeTenantContact,
        treeTenantDkAcc,
        enumerator,
        enumcontact,
        GroupNo,
        AoI
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
    console.log("Executing Query with Values:", values);
    try {
      const [results] = await connection.promise().query(query, values);
      res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
      console.error("Database Insert Error:", err);
      res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
  });

app.post('/api/get-timber-rate', async (req, res) => {
    const { timberCats, timberClass } = req.body;
    // Expecting timberCats to be an array, e.g., ['1', '2']
    if (!Array.isArray(timberCats) || !timberClass) {
        return res.status(400).json({ status: 'error', message: 'Invalid input' });
    }

    const placeholders = timberCats.map(() => '?').join(','); // For IN clause
    const query = `SELECT timbercat, rate FROM treerate WHERE timbercat IN (${placeholders}) AND \`class\` = ?`;

    try {
        const [results] = await connection.promise().query(query, [...timberCats, timberClass]);
        if (results.length > 0) {
            res.json({ status: 'success', rates: results });
        } else {
            res.json({ status: 'error', message: 'Rates not found' });
        }
    } catch (err) {
        console.error('Database error:', err);
        res.status(500).json({ status: 'error', message: 'Database error' });
    }
});

//Sapling section
// Example: get saplings based on category
app.get('/api/saplings', async (req, res) => {
    const categoryId = req.query.categoryId;
  
    if (!categoryId || categoryId === '0') {
      return res.json([]); 
    }
  
    try {
      const [rows] = await connection.promise().query(
        'SELECT sapling FROM saplingrate WHERE sapcat = ?',
        [categoryId]
      );
      res.json(rows); // rows is like [{ sapling: 'Name' }, ...]
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to fetch saplings' });
    }
  });

// Fetch sapling rate based on category and sapling name
app.get('/api/sapling-rate', async (req, res) => {
    const { categoryId, sapling } = req.query;
  
    if (!categoryId || !sapling || categoryId === '0' || sapling === '0') {
      return res.json({ success: false, message: 'Invalid parameters' });
    }
  
    try {
      const [rows] = await connection.promise().query(
        `SELECT rate FROM saplingrate WHERE sapcat = ? AND sapling = ?`,
        [categoryId, sapling]
      );
  
      if (rows.length > 0) {
        res.json({ success: true, rate: rows[0].rate });
      } else {
        res.json({ success: false, message: 'Rate not found' });
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  });

//***********************************************************/
//1 Phase tree Modules
//***********************************************************/
// Endpoint to get Fodder details for a specific CID
app.get('/fetch-treedetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, CropTenantCID, contact, dkaccount FROM `1phasecrops` WHERE CID = ?',
        //fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType ,benificiary FROM `1phasefodder` WHERE CID = ?',
        //fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
        //livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType, livestockTenantCID, livestockcontact, livestockdkacc FROM `1phaselivestock` WHERE owner_cid = ?',
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost, benificiary FROM `1phasestructure` WHERE CID = ?',
        trees: 'SELECT CID, ownerName, tree_plotid,TreeSpeciesLocal,TreeTotalVolume_M3,SaplingCount,PolesCount,TreeCount,treeTenantcid, treetenantcontact, treetenantdkacc FROM `1phasetrees` WHERE CID = ?'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key], [cid]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error); // Log error details
            throw error; // Re-throw the error to be caught by Promise.all's catch
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching 1Phase data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});

//update tree
const uploadPath5 = 'uploads/tree/';
fs.mkdirSync(uploadPath5, { recursive: true });

// Configure multer storage
const storage6 = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath5);
  },
  filename: (req, file, cb) => {
    const cid = req.body.cid;
    const ext = path.extname(file.originalname);
    let filename = '';

    // if (file.fieldname === 'scannedDoc1') {
    //   filename = `${cid}_auth_letter${ext}`;
    // } else if (file.fieldname === 'scannedDoc2') {
    //   filename = `${cid}_affidavit${ext}`;
    // } else {
    //   filename = `${cid}_unknown${ext}`;
    // }

    cb(null, filename);
  }
});
const upload6 = multer({ storage: storage6 });

app.post('/update-tree-cid', upload6.fields([
    { name: 'scannedDoc1', maxCount: 1 },
    { name: 'scannedDoc2', maxCount: 1 }
  ]), (req, res) => {
    console.log('req.files:', req.files); // debug
    console.log('req.body:', req.body);   // debug
  
    const { 
      cid, 
      TreeTenantCID, 
      TreeTenantContact, 
      TreeTenantDkacc  
    } = req.body;
  
    const files = req.files;
  
    const filePaths = {};
    if (files['scannedDoc1']) {
      filePaths.authLetter = files['scannedDoc1'][0].path;
    }
    if (files['scannedDoc2']) {
      filePaths.affidavit = files['scannedDoc2'][0].path;
    }
  
    const sql = `
      UPDATE 1phasetrees
      SET treeTenantcid=?, treeTenantcontact=?, treeTenantdkacc=?, scannedfileauthletter=?, scannedfileAff=?
      WHERE cid=?
    `;
    const params = [
      TreeTenantCID,
      TreeTenantContact,
      TreeTenantDkacc,
      filePaths.authLetter || null,
      filePaths.affidavit || null,
      cid
    ];
  
    connection.query(sql, params, (err, results) => {
      if (err) {
        console.error('DB error:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      if (results.affectedRows === 0) {
        return res.status(404).json({ error: 'CID not found' });
      }
      res.json({ message: 'Record updated successfully' });
    });
  });


//---------------------------------------------------------------
// Route to submit data for Fodder Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbfodder', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload
    const { plotID, foddert, farea, foddercount, ot, tcid,claimant,tcontact,tdkacc, rate, amt,enumerator,enumeratorC, team,aoi } = req.body;
    console.log("Parsed Values:", plotID, foddert, farea, foddercount, ot, tcid,claimant,tcontact,tdkacc, rate, amt,enumerator,enumeratorC,team,aoi);

    const query = `INSERT INTO fodder (plotid, fodderType, fodderArea, fodderCount, ownerortenant,tcid,claimant,fodderTcontact,fodderTdkacc,Rate, Amount,enumerator,enumcontact,GroupNo,AoI)VALUES (?,?,?,?,?, ?, ?, ?, ?, ?, ?, ?,?,?,?)`;

    const values = [plotID, foddert, farea, foddercount, ot, tcid,claimant,tcontact,tdkacc, rate, amt, enumerator,enumeratorC,team,aoi];

   // console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        return res.status(500).json({ status: 'error', message: 'Database insert error', error: err.message });
    }
});
// Endpoint to fetch fodder rate by ID
app.get('/api/fodder-rate', async (req, res) => {
    const { id: fodderId } = req.query;

    // Correct condition: check if fodderId is '0'
    if (fodderId === '0') {
        return res.json({ success: false, message: 'Invalid parameters' });
    }

    try {
        const [rows] = await connection.promise().query(
            `SELECT rate FROM fodderrate WHERE id = ?`,
            [fodderId]
        );

        if (rows.length > 0) {
            res.json({ success: true, rate: rows[0].rate });
        } else {
            res.json({ success: false, message: 'Rate not found' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});


//1 Phase Fodder Modules
//***********************************************************/
// Endpoint to get Fodder details for a specific CID
app.get('/fetch-fodderdetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, CropTenantCID, contact, dkaccount FROM `1phasecrops` WHERE CID = ?',
        fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodderArea,landType ,fodderTenantcid, fodderTenantcontact, fodderTenantdkacc FROM `1phasefodder` WHERE CID = ?',
        //fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
        //livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType, livestockTenantCID, livestockcontact, livestockdkacc FROM `1phaselivestock` WHERE owner_cid = ?',
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost, benificiary FROM `1phasestructure` WHERE CID = ?',
       // trees: 'SELECT CID, ownerName, tree_plotid,TreeCount,tree_cost,treeTenantcid, treetenantcontact, treetenantdkacc FROM `1phasetrees` WHERE CID = ?'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key], [cid]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error); // Log error details
            throw error; // Re-throw the error to be caught by Promise.all's catch
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching 1Phase data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});

//update fodder
// app.post('/update-fodder-cid', (req, res) => {
//     let { cid, fodderTenantCID, fodderTenantContact, fodderTenantDkacc } = req.body;

//     if (!cid) {
//         return res.status(400).json({ error: 'CID is required' });
//     }

//     // Convert empty strings to null
//     fodderTenantCID = fodderTenantCID === '' ? null : fodderTenantCID;
//     fodderTenantContact = fodderTenantContact === '' ? null : fodderTenantContact;
//     fodderTenantDkacc = fodderTenantDkacc === '' ? null : fodderTenantDkacc;

//      console.log('Updating record:', {
//         cid,
//         fodderTenantCID,
//         fodderTenantContact,
//         fodderTenantDkacc
//     });

//     const sql = `
//         UPDATE 1phasefodder
//         SET fodderTenantCID=?, fodderTenantcontact=?, fodderTenantdkacc=?
//         WHERE cid=?
//     `;

//     connection.query(sql, [fodderTenantCID, fodderTenantContact, fodderTenantDkacc, cid], (err, results) => {
//         if (err) {
//             console.error('Database error:', err);
//             return res.status(500).json({ error: 'Database error' });
//         }

//         console.log('Update results:', results);
//         if (results.affectedRows === 0) {
//             return res.status(404).json({ error: 'CID not found' });
//         }

//         res.json({ message: 'Record updated successfully' });
//     });
// });

//Update and Upload fooder
const uploadPath1 = 'uploads/fodder/';
fs.mkdirSync(uploadPath1, { recursive: true });

// Configure multer storage
const storage2 = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath1);
  },
  filename: (req, file, cb) => {
    const cid = req.body.cid;
    const ext = path.extname(file.originalname);
    let filename = '';

    // if (file.fieldname === 'scannedDoc1') {
    //   filename = `${cid}_auth_letter${ext}`;
    // } else if (file.fieldname === 'scannedDoc2') {
    //   filename = `${cid}_affidavit${ext}`;
    // } else {
    //   filename = `${cid}_unknown${ext}`;
    // }

    cb(null, filename);
  }
});

// Initialize multer upload before route
const upload2 = multer({ storage: storage2 });
app.post('/update-fodder-cid', upload2.fields([
  { name: 'scannedDoc1', maxCount: 1 },
  { name: 'scannedDoc2', maxCount: 1 }
]), (req, res) => {
  console.log('req.files:', req.files); // debug
  console.log('req.body:', req.body);   // debug

  // Use exact keys from req.body
  const { 
    cid, 
    FodderTenantCID, 
    FodderTenantContact, 
    FodderTenantDkacc 
  } = req.body;

  const files = req.files;

  const filePaths = {};
  if (files['scannedDoc1']) {
    filePaths.authLetter = files['scannedDoc1'][0].path;
  }
  if (files['scannedDoc2']) {
    filePaths.affidavit = files['scannedDoc2'][0].path;
  }

  const sql = `
    UPDATE 1phasefodder
    SET fodderTenantcid=?, fodderTenantcontact=?, fodderTenantdkacc=?, scannedfileauthletter=?, scannedfileAff=?
    WHERE cid=?
  `;
  const params = [
    FodderTenantCID,
    FodderTenantContact,
    FodderTenantDkacc,
    filePaths.authLetter || null,
    filePaths.affidavit || null,
    cid
  ];

  connection.query(sql, params, (err, results) => {
    if (err) {
      console.error('DB error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: 'CID not found' });
    }
    res.json({ message: 'Record updated successfully' });
  });
});

//---------------------------------------------------------------
// Route to submit data for Structure Owner Info parcelbased
//---------------------------------------------------------------
app.post('/submit-structureOwner', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload
    const { plotID, cid, name, contact,location, noofstructure, team } = req.body;
    console.log("Parsed Values:", plotID, cid, name, contact, noofstructure, team);

    const query = `INSERT INTO structureowner (plotid, cid, name, contact,location, numberosStructures, GroupNo) VALUES (?, ?, ?, ?, ?, ?,?)`;

    const values = [plotID, cid, name, contact, location,noofstructure, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        // Send a response indicating duplicate data
        if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
            return res.status(409).json({
                status: 'duplicate',
                message: 'Duplicate Data - Data Entered for Structure Owner. Please continue with entry of Structure Detail.',
                error: err.message
            });
        }
        return res.status(500).json({
            status: 'error',
            message: 'Database insert error',
            error: err.message
        });
    }
});


//1 Phase Structure Modules
//***********************************************************/
// Endpoint to get Structure details for a specific CID
app.get('/fetch-Structuredetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, CropTenantCID, contact, dkaccount FROM `1phasecrops` WHERE CID = ?',
        //fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType ,fodderTenantcid, fodderTenantcontact, fodderTenantdkacc FROM `1phasefodder` WHERE CID = ?',
        //fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
        //livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType, livestockTenantCID, livestockcontact, livestockdkacc FROM `1phaselivestock` WHERE owner_cid = ?',
        structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structureownercid,structureownercontact, structuredkacc FROM `1phasestructure` WHERE CID = ?',
       // trees: 'SELECT CID, ownerName, tree_plotid,TreeCount,tree_cost,treeTenantcid, treetenantcontact, treetenantdkacc FROM `1phasetrees` WHERE CID = ?'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key], [cid]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error); // Log error details
            throw error; // Re-throw the error to be caught by Promise.all's catch
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching 1Phase data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});

//update structure
const uploadPath4 = 'uploads/structure/';
fs.mkdirSync(uploadPath4, { recursive: true });

// Configure multer storage
const storage5 = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath4);
  },
  filename: (req, file, cb) => {
    const cid = req.body.cid;
    const ext = path.extname(file.originalname);
    let filename = '';

    // if (file.fieldname === 'scannedDoc1') {
    //   filename = `${cid}_auth_letter${ext}`;
    // } else if (file.fieldname === 'scannedDoc2') {
    //   filename = `${cid}_affidavit${ext}`;
    // } else {
    //   filename = `${cid}_unknown${ext}`;
    // }

    cb(null, filename);
  }
});
const upload5 = multer({ storage: storage5 });
app.post('/update-structure-cid', upload5.fields([
    { name: 'scannedDoc1', maxCount: 1 },
    { name: 'scannedDoc2', maxCount: 1 }
  ]), (req, res) => {
    console.log('req.files:', req.files); // debug
    console.log('req.body:', req.body);   // debug
  
    const { 
      cid, 
      StructureTenantCID, 
      StructureTenantContact, 
      StructureTenantDkacc 
    } = req.body;
  
    const files = req.files;
  
    const filePaths = {};
    if (files['scannedDoc1']) {
      filePaths.authLetter = files['scannedDoc1'][0].path;
    }
    if (files['scannedDoc2']) {
      filePaths.affidavit = files['scannedDoc2'][0].path;
    }
  
    const sql = `
      UPDATE 1phasestructure
      SET structureownercid=?, structureownercontact=?, structuredkacc=?, scannedfileauthletter=?, scannedfileAff=?
      WHERE cid=?
    `;
    const params = [
      StructureTenantCID,
      StructureTenantContact,
      StructureTenantDkacc,
      filePaths.authLetter || null,
      filePaths.affidavit || null,
      cid
    ];
  
    connection.query(sql, params, (err, results) => {
      if (err) {
        console.error('DB error:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      if (results.affectedRows === 0) {
        return res.status(404).json({ error: 'CID not found' });
      }
      res.json({ message: 'Record updated successfully' });
    });
  });

//-------------------------------------
// Configure storage for multer for photo upload
//-------------------------------------
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = 'uploads/'; // Define your upload folder
        fs.mkdirSync(uploadPath, { recursive: true }); // Ensure upload directory exists
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const plotID = req.body.plotID; // Get plotID from request body
        const structureID = req.body.sid; // Get structureID from request body

        // Check for undefined values
        if (!plotID) {
            console.error('Plot ID is undefined for file upload');
            return cb(new Error('Plot ID is required for file upload'));
        }

        if (!structureID) {
            console.error('Structure ID is undefined for file upload');
            return cb(new Error('Structure ID is required for file upload'));
        }

        // Set customized filename
        cb(null, `${plotID}-${structureID}${path.extname(file.originalname)}`);
    }
});

const upload = multer({ storage: storage }); // Initialize multer


// Handle form submission for structure details with photo upload
app.post('/submit-structureDetails', upload.single('uploadphoto'), async (req, res) => {
    // Check if upload was successful
    console.log("Full req.body:", req.body);
    if (!req.file) {
        console.error("File upload failed.");
        return res.status(400).json({
            status: 'error',
            message: 'File upload failed. Please check the file and try again. Photo is required.'
        });
    }

    const { structurename, plotID,so,cid,dkaccount,contact, structuretype, structuredes, enumerator, aoi } = req.body;
    const uploadphotoPath = req.file.path; // Save the path of the uploaded file

    // Log received data before SQL query
    console.log("Received Data:", {
        structurename,
        plotID,
        so,
        cid,
        dkaccount,
        contact,
        structuretype,
        structuredes,
        enumerator,
        aoi,
        uploadphotoPath,
        structureID: req.body.sid // Log the correct structure ID
    });

    const query = `INSERT INTO structure (structureNameId, plotid,owner,cid,dkaccount,contact, structureTypeId, structureDescription, photopath, enumerator, AoI) VALUES (?, ?, ?, ?, ?, ?,?,?,?,?,?)`;
    const values = [structurename, plotID, so,cid,dkaccount,contact,structuretype, structuredes, uploadphotoPath, enumerator, aoi];

    // Execute the insert query
    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        return res.status(500).json({
            status: 'error',
            message: 'SQL Error - ' + err.message,
        });
    }
});

// Route to handle replacement of existing photo
// app.post('/uploadReplacePhoto', upload.single('photo'), async (req, res) => {
//     try {
//         const { structureId, filename } = req.body;
//         const file = req.file;

//         if (!structureId || !filename || !file) {
//             return res.status(400).json({ success: false, message: 'Missing required data' });
//         }

//         const filePath = path.join(uploadDir, filename);

//         // Overwrite the existing file
//         await fs.writeFile(filePath, file.buffer);

//         // Optionally, update database record with new photo path here

//         const photoPath = `/uploads/${filename}`;
//         res.json({ success: true, photoPath: photoPath });
//     } catch (err) {
//         console.error('Error in /uploadReplacePhoto:', err);
//         res.status(500).json({ success: false, message: 'Server error during photo upload' });
//     }
// });

const uploadDir = path.join(__dirname, 'uploads');
//await fs.mkdir(uploadDir, { recursive: true });

app.post('/uploadReplacePhoto', upload.single('photo'), async (req, res) => {
    try {
        console.log('Upload route hit');
        const { structureId, filename } = req.body;
        const file = req.file;

        if (!structureId || !filename || !file) {
            return res.status(400).json({ success: false, message: 'Missing required data' });
        }

        const filePath = path.join(uploadDir, filename);
        await fs.writeFile(filePath, file.buffer);
        const photoPath = `/uploads/${filename}`;
        res.json({ success: true, photoPath });
    } catch (err) {
        console.error('Error in /uploadReplacePhoto:', err);
        res.status(500).json({ success: false, message: 'Server error during photo upload' });
    }
});


//--------------------------------------------------------
// This endpoint retrieves areas based on structureId
//--------------------------------------------------------
app.get('/areas/:structureId', async (req, res) => {
    const structureId = req.params.structureId; // Get the structureId from the request

    // Define the SQL query
    const query = 'SELECT * FROM methodqcgarea WHERE structureId = ?';

    // Execute the query
    try {
        const [results] = await connection.promise().query(query, [structureId]);
        res.json(results);
    } catch (error) {
        console.error('Error fetching areas:', error);
        return res.status(500).json({ message: "Error fetching areas" });
    }
});

// Endpoint to handle updating area data (This endpoint seems to refer to a global areaData array which is not defined. Likely needs to update the DB)
// Assuming this should update the DB:
app.put('/update-methodqcgarea/:areaNo', async (req, res) => {
    const areaNo = parseInt(req.params.areaNo, 10);
    const { length, width, no } = req.body; // Assuming 'no' is the quantity column name

    if (isNaN(areaNo)) {
        return res.status(400).json({ message: "Invalid Area Number." });
    }

    const calculatedArea = length * width * no; // Recalculate area

    const query = `UPDATE methodqcgarea SET length = ?, width = ?, no = ?, calculatedarea = ? WHERE areaNo = ?`;
    const values = [length, width, no, calculatedArea, areaNo];

    try {
        const [results] = await connection.promise().query(query, values);

        if (results.affectedRows > 0) {
            // Fetch the updated row to return to the frontend
            const [updatedRow] = await connection.promise().query('SELECT * FROM methodqcgarea WHERE areaNo = ?', [areaNo]);
            return res.status(200).json({ message: "Area updated successfully.", area: updatedRow[0] });
        } else {
            return res.status(404).json({ message: "Area not found!" });
        }
    } catch (error) {
        console.error('Error updating area:', error);
        return res.status(500).json({ message: 'Failed to update area.' });
    }
});


// -----------------------------------
// Delete record based on structure ID
//------------------------------------
app.delete('/delete-structure/:id', async (req, res) => {
    const structureID = parseInt(req.params.id, 10);

    // Validate structure ID
    if (isNaN(structureID)) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid structure ID',
        });
    }

    const query = `DELETE FROM structure WHERE structureId = ?`;
    try {
        const [results] = await connection.promise().query(query, [structureID]);

        // If no rows were affected, that means the ID was not found
        if (results.affectedRows === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Record not found',
            });
        }

        console.log(`Record with ID ${structureID} deleted successfully.`);

        // Successfully deleted record
        res.status(200).json({
            status: 'success',
            message: 'Record deleted successfully'
        });
    } catch (err) {
        console.error("Database Delete Error:", err);
        return res.status(500).json({
            status: 'error',
            message: 'SQL Error - ' + err.message,
        });
    }
});
//-------------------------------------------
// Route for fetching the latest structure ID
//--------------------------------------------
app.get('/latest-structure-id/:plotID', async (req, res) => {
    const { plotID } = req.params;
    const query = 'SELECT count(structureId) AS latestID FROM structure WHERE plotID = ?';

    try {
        const [results] = await connection.promise().query(query, [plotID]);

        const latestID = (results[0]?.latestID || 0) + 1; // Increment if ID found
        res.json({ latestStructureID: latestID });
    } catch (err) {
        console.error('Error fetching latest structure ID:', err);
        return res.status(500).json({ error: 'Database query failed' });
    }
});


//--------------------------------------------------------
// Route for fetching the Itemcode and Description for BoQ
//--------------------------------------------------------
// API endpoint to get item codes
app.get('/api/itemcodes', async (req, res) => {
    const query = 'SELECT itemcode, description, unit, rate FROM itemrateboq;';
    try {
        const [results] = await connection.promise().query(query);
        res.json(results);
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: 'Database query error' }); // Return error as JSON
    }
});


//--------------------------------------------------------
// Route for fetching the Itemcode and Description for QCG
//--------------------------------------------------------
app.get('/api/itemcodes1', async (req, res) => {
    const query = 'SELECT ItemCode, Description, Rate FROM itemrateqcg;';
    try {
        const [results] = await connection.promise().query(query);
        res.json(results);
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: 'Database query error' }); // Return error as JSON
    }
});

// Fetch area data endpoint for Total Area
app.get('/fetch-totarea-data', async (req, res) => {
    const structureId = parseInt(req.query.structureId);

    if (isNaN(structureId)) {
        return res.status(400).json({ error: "Invalid Structure ID" });
    }
    //--------------------------------------------------------
    // Query to fetch the total area for the given structureId
    //--------------------------------------------------------
    const query = `select SUM(calculatedarea) as totArea from methodqcgarea where structureId=?`;

    try {
        const [results] = await connection.promise().query(query, [structureId]);

        // Access the total area using the correct key
        const totArea = results[0]?.totArea || 0; // Default to 0 if no rows

        // Return total area as part of the response
        res.json({ totArea: totArea });
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: "Internal server error" });
    }
});
// Fetch base rate for a specific item code
app.get('/fetch-base-rate', async (req, res) => {
    const itemcode = parseInt(req.query.itemcode);

    if (isNaN(itemcode)) {
        return res.status(400).json({ error: "Invalid ItemCode" });
    }

    // Query to fetch the Rate for the given ItemCode
    const query = `SELECT Rate FROM itemrateqcg WHERE ItemCode = ?`;

    try {
        const [results] = await connection.promise().query(query, [itemcode]);

        // Access the Rate using the correct key
        const rate = results[0]?.Rate || 0; // Default to 0 if no rows

        // Return total area as part of the response and ensure the key is in lower case
        res.json({ rate: rate });
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: "Internal server error" });
    }
});
//----------------------------------
//Calculate avg room size factor
//----------------------------------
app.get('/fetch-avRSF', async (req, res) => {
    const avroomsize = parseInt(req.query.avroomsize);

    if (isNaN(avroomsize)) {
        return res.status(400).json({ error: "Invalid Average Room Size" });
    }

    // Query to fetch the AvRoomSizeFactor for the given AvRoomSize
    const query = `SELECT RoomSizeFactor FROM roomsizefactor WHERE avroomsize = ?`;

    try {
        const [results] = await connection.promise().query(query, [avroomsize]);

        // Access the Rate using the correct key
        const RoomSizeFactor = results[0]?.RoomSizeFactor || 0; // Default to 0 if no rows

        // Return total area as part of the response and ensure the key is in lower case
        res.json({ RoomSizeFactor: RoomSizeFactor });
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: "Internal server error" });
    }
});

//---------------------------------------------------
// Endpoint to submit form for QCG specification data
//----------------------------------------------------
app.post('/submit-specqcg', upload.none(), async (req, res) => {
    console.log("Full Request Body:", req.body); // Log the full request body

    const { structureId, nooffloors, foundationp, ss, pw, df, wf, ff, cf, cornices, rr, ef, pf, ratethetype, dp, totarea, height, roomno, ages, yearcons,
        economiclife, itemcode, basedrate, costindex, deduction, reasondeduction, avgroomsize, avgroomsizeF, scost, costadjusted } = req.body;

    // Insert into the database
    const query = `INSERT INTO specificationqcg (structureId, nooffloors,foundationplinth,superstructure,partitiowallfinish,doorframesshutter,windowsframesshutter,flooringfinish,ceilingfinish,cornices,roofingtruss,electricalwiringfitting,plumbingsanitaryfitting,ratethetypefinishingprovided,drainageplinthprotection,totarea,height,roomNo,ageofStructure, yearofconstruction,economiclifespan,itemCode, baseRate,costindex,deduction,reasonfordeduction,avRoomsize,avroomsizefactor,structureCost,costadjusted) VALUES (?, ?,?, ?, ?, ?, ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
    const values = [structureId, nooffloors, foundationp, ss, pw, df, wf, ff, cf, cornices, rr, ef, pf, ratethetype, dp, totarea,
        height,
        roomno,
        ages,
        yearcons,
        economiclife,
        itemcode,
        basedrate,
        costindex,
        deduction,
        reasondeduction,
        avgroomsize,
        avgroomsizeF,
        scost,
        costadjusted];

    try {
        const [results] = await connection.promise().query(query, values);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
    } catch (err) {
        console.error("Database Insert Error:", err);
        return res.status(500).json({
            status: 'error',
            message: 'SQL Error - ' + err.message,
        });
    }
});

//----------------------------------------------------------------
// Endpoint to get the maximum area number for a given structureId
//----------------------------------------------------------------
app.get('/maxAreano-data', async (req, res) => {
    const structureId = parseInt(req.query.structureId);

    if (isNaN(structureId)) {
        return res.status(400).json({ error: "Invalid Structure ID" });
    }

    // Query to fetch the maximum areaNo for the given structureId
    const query = `
        SELECT MAX(areaNo) AS maxAreaNo
        FROM methodqcgarea
        WHERE structureId = ?
    `;

    try {
        const [results] = await connection.promise().query(query, [structureId]);

        // Determine the next available area number
        const maxAreaNo = results[0]?.maxAreaNo !== null ? results[0].maxAreaNo + 1 : 1;

        // Return maxAreaNo as part of the response
        res.json({ nextAreaNo: maxAreaNo });
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: "Internal server error" });
    }
});
//--------------------------------------------------
// Endpoint to submit form for Method QCG Areas data
//--------------------------------------------------
app.post('/submit-methodqcgarea', upload.none(), async (req, res) => {
    console.log("Full Request Body:", req.body); // Log the full request body

    // Since req.body is an array, loop through each item in it
    const data = Array.isArray(req.body) ? req.body : [req.body]; // Ensure it is an array

    // Insert data for each item
    for (let item of data) {
        const { structureId, areaNo, length, width, no, calculatedArea } = item;

        const query = `INSERT INTO methodqcgarea (structureId, areaNo, length, width, no, calculatedarea) VALUES (?, ?, ?, ?, ?, ?)`;
        const values = [structureId, areaNo, length, width, no, calculatedArea]; // Adjust areaNo as per your logic

        try {
            await connection.promise().query(query, values);
        } catch (error) {
            console.error("Database Insert Error:", error);
            return res.status(500).json({
                status: 'error',
                message: 'SQL Error - ' + error.message,
            });
        }
    }

    // If all inserts are successful
    res.status(200).json({ status: 'success', message: 'Data inserted successfully' });
});

//---------------------------
// Get all areas for managing
//---------------------------
app.get('/areas', async (req, res) => {
    try {
        const [results] = await connection.promise().query('SELECT * FROM methodqcgarea');
        res.json(results);
    } catch (err) {
        console.error(err);
        return res.status(500).json(err);
    }
});
//---------------------------
// Add an area posting
//---------------------------
app.post('/areas', async (req, res) => {
    const { structureId, areaNo, length, width, no } = req.body;
    const calculatedArea = parseFloat(length) * parseFloat(width) * parseInt(no); // Assuming calculated area is length * width * no
     if (isNaN(calculatedArea)) {
         return res.status(400).json({ message: "Invalid input for area calculation." });
     }
    try {
        const [result] = await connection.promise().query('INSERT INTO methodqcgarea (structureId, areaNo, length, width, no, calculatedArea) VALUES (?, ?, ?, ?, ?, ?)',
            [structureId, areaNo, length, width, no, calculatedArea]);
        res.status(201).json(result);
    } catch (err) {
        console.error(err);
        return res.status(500).json(err);
    }
});

//---------------------------
// Update an area
//---------------------------
app.put('/areas/:id', async (req, res) => {
    const { id } = req.params;
    const { structureId, areaNo, length, width, no } = req.body;
    const calculatedArea = parseFloat(length) * parseFloat(width) * parseInt(no);
     if (isNaN(calculatedArea)) {
         return res.status(400).json({ message: "Invalid input for area calculation." });
     }
    try {
        const [result] = await connection.promise().query('UPDATE methodqcgarea SET structureId = ?, areaNo = ?, length = ?, width = ?, no = ?, calculatedArea = ? WHERE id = ?',
            [structureId, areaNo, length, width, no, calculatedArea, id]);
        res.json(result);
    } catch (err) {
        console.error(err);
        return res.status(500).json(err);
    }
});

//---------------------------
// Delete an area
//---------------------------
app.delete('/areas/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await connection.promise().query('DELETE FROM methodqcgarea WHERE id = ?', [id]);
        res.json(result);
    } catch (err) {
        console.error(err);
        return res.status(500).json(err);
    }
});

// Endpoint to delete a specific area by structureId and areaNo
app.delete('/areas/:structureId/:areaNo', async (req, res) => {
    const { structureId, areaNo } = req.params;

    try {
        const [result] = await connection.promise().query('DELETE FROM methodqcgarea WHERE structureId = ? AND areaNo = ?',
            [structureId, areaNo]);

        // Check if any rows were affected
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Area not found or already deleted' });
        }

        res.json({ message: 'Area deleted successfully' });
    } catch (err) {
        console.error(err); // Log error for debugging
        return res.status(500).json({ error: 'Failed to delete area' });
    }
});

// Endpoint to check if structureId exists in specificationqcg or boqadjustment
app.get('/check-specification/:structureId', async (req, res) => {
    const structureId = req.params.structureId;

    // SQL Query to check for existence in both tables
    const query = `
        SELECT
            COALESCE(s.structureId, b.structureId) AS merged_structureId
        FROM
            specificationqcg s
        LEFT JOIN
            boqadjustment b ON s.structureId = b.structureId
        WHERE
            s.structureId = ?

        UNION

        SELECT
            COALESCE(s.structureId, b.structureId) AS merged_structureId
        FROM
            specificationqcg s
        RIGHT JOIN
            boqadjustment b ON s.structureId = b.structureId
        WHERE
            b.structureId = ?;
    `;

    try {
        // Execute query with the structureId parameter
        const [results] = await connection.promise().query(query, [structureId, structureId]);

        // Check if results length is greater than 0
        const exists = results.length > 0;
        res.json({ exists });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: 'error', message: error.message });
    }
});

//Area Number with structureID
app.put('/areas/:structureId/:areaNo', async (req, res) => {
    const { structureId, areaNo } = req.params;
    const { length, width, no } = req.body; // Removed calculatedarea from body, calculate it

    console.log('Received data for update:', { structureId, areaNo, length, width, no }); // Debugging line

    let updates = [];
    let params = [];
    let calculatedArea = null;

    if (length !== undefined && width !== undefined && no !== undefined) {
         calculatedArea = parseFloat(length) * parseFloat(width) * parseInt(no);
         if (isNaN(calculatedArea)) {
              return res.status(400).json({ message: "Invalid input for area calculation." });
         }
         updates.push('calculatedarea = ?');
         params.push(calculatedArea);
    }

    if (length !== undefined) {
        updates.push('length = ?');
        params.push(length);
    }
    if (width !== undefined) {
        updates.push('width = ?');
        params.push(width);
    }
    if (no !== undefined) {
        updates.push('no = ?');
        params.push(no);
    }


    if (updates.length === 0) {
        return res.status(400).json({ message: 'No fields to update' });
    }

    const sql = `UPDATE methodqcgarea SET ${updates.join(', ')} WHERE structureId = ? AND areaNo = ?`;
    params.push(structureId, areaNo);

    try {
        const [result] = await connection.promise().query(sql, params);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Data not found' });
        }

        res.json({ message: 'Updated successfully', calculatedArea: calculatedArea }); // Return calculated area
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Failed to update' });
    }
});

//--------------------------------------------
// Endpoint to submit form for Method BoQ data
//--------------------------------------------
app.post('/submit-methodboq', upload.none(), async (req, res) => {
    console.log("Full Request Body:", req.body); // Log the full request body

    // Ensure request body is an array and not empty
    if (!Array.isArray(req.body) || req.body.length === 0) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid data format. Please send an array of items.'
        });
    }
    const insertPromises = req.body.map(item => {
        const {
            structureId = null,
            itemcode = null,
            unit = null,
            no = null,
            length = null,
            width = null,
            height = null,
            qty = null,
            rate = null,
            amount = null, // Amount is calculated on the frontend, use it directly
            remarks=null
        } = item;


        console.log("Received Data:", {
            structureId,
            itemcode,
            unit,
            no,
            length,
            width,
            height,
            qty,
            rate,
            amount,
            remarks
        });


        const query = `INSERT INTO methodbillofqty (structureId, itemCode, unit, no, length, width, height, qty, rate, total,remarks) VALUES (?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const values = [structureId, itemcode, unit, no, length, width, height, qty, rate, amount,remarks];

        return connection.promise().query(query, values); // Return the promise directly
    });

    try {
        const results = await Promise.all(insertPromises);
        res.status(200).json({ status: 'success', message: 'Data inserted successfully', results });
    } catch (err) {
        console.error("Database Insert Error:", err);
        res.status(500).json({
            status: 'error',
            message: 'Insertion Error - ' + err.message,
        });
    }
});


// Endpoint to delete a BoQ methodbillofQty
app.delete('/boq/:structureId/:itemcode', async (req, res) => {
    const { structureId, itemcode } = req.params; // Corrected parameter name

    try {
        // SQL query should have the correct parameterization
        const [result] = await connection.promise().query('DELETE FROM methodbillofqty WHERE structureId = ? AND itemCode = ?',
            [structureId, itemcode]); // Corrected parameter name

        // Check if any rows were affected
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Item code not found or already deleted' });
        }

        res.json({ message: 'Item code deleted successfully' });
    } catch (err) {
        console.error(err); // Log error for debugging
        return res.status(500).json({ error: 'Failed to delete Itemcode' });
    }
});

//Fetch Total Cost for a structureID
app.get('/api/getTotalCost/:structureId', async (req, res) => {
    const structureId = parseInt(req.params.structureId); // Changed to use params

    // Validate the structureId to ensure it's a number
    if (isNaN(structureId)) {
        return res.status(400).json({ error: "Invalid Structure ID" });
    }

    // Query to fetch the sum of total from methodbillofqty for the given structureId
    const query = `
        SELECT SUM(total) AS total_sum FROM methodbillofqty
        WHERE structureId = ?
    `;

    try {
        const [results] = await connection.promise().query(query, [structureId]);

        // Check for results; if no results, total sum will be null
        const totalCost = results[0]?.total_sum !== null ? results[0].total_sum : 0; // Use ?. for optional chaining

        // Return totalCost as part of the response
        res.json({ totalCost });
    } catch (err) {
        console.error('Database query error:', err);
        return res.status(500).json({ error: "Internal server error" });
    }
});


// API endpoint to get methodbillofqty data
app.get('/get-methodbillofqty-data', (req, res) => {
  try {
    const structureId = req.query.structureId;
    if (!structureId) {
      console.error('Missing structureId parameter');
      return res.status(400).json({ error: 'structureId query parameter is required' });
    }

    const sql = `
      SELECT *
      FROM methodbillofqty
      WHERE structureId = ?
    `;

    console.log(`[${new Date().toISOString()}] Received request for structureId: ${structureId}`);

    // Use your pool object
    pool.query(sql, [structureId], (err, results) => {
      if (err) {
        console.error('Database query error:', {
          message: err.message,
          code: err.code,
          sqlMessage: err.sqlMessage,
          sqlState: err.sqlState,
          sql: sql,
          parameters: [structureId],
        });
        return res.status(500).json({ error: 'Database error' });
      }

      console.log(`[${new Date().toISOString()}] Query results for structureId ${structureId}:`, results);
      res.json(results);
    });
  } catch (err) {
    console.error('Unexpected error in /get-methodbillofqty-data:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});


//--------------------------------------------------
// Endpoint to submit form for Method BoQ adjustment data
//--------------------------------------------------
app.post('/submit-methodboqadj', async (req, res) => {
    console.log("Received data for boq adjustment:", req.body);

    if (!Array.isArray(req.body) || req.body.length === 0) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid data format for BOQ adjustment.'
        });
    }

    const insertPromises = req.body.map(item => {
        // PROBLEM: If item.structureId is undefined or null in the received array,
        // the 'structureId' variable here will be null, leading to the DB error.
        const {
            structureId = null, // This default to null can be dangerous if DB is NOT NULL
            totalcost = null,
            electricalworks = null, // Make sure case matches DB column
            costindex = null,
            deduction = null,
            reasondeduction = null,
            finalvaluestructure = null // Make sure case matches DB column
        } = item;

        // Add a check here before querying the DB
        if (structureId === null) {
            console.error("Skipping BOQ adjustment insert for item due to missing structureId:", item);
            // Return a resolved promise or a specific error indicator for this item
            return Promise.resolve({ status: 'skipped', message: 'Missing structureId' });
        }


        const query = `INSERT INTO boqadjustment (structureId, totalcost, electricalworks, costindex, deduction, reasondeduction, finalvaluestructure) VALUES (?, ?, ?, ?, ?, ?, ?)`;
        const values = [structureId, totalcost, electricalworks, costindex, deduction, reasondeduction, finalvaluestructure];

        console.log("Executing BOQ adjustment query:", query, values); // Log query details
        return connection.promise().query(query, values);
    });

    try {
        const results = await Promise.all(insertPromises);
        // Filter out skipped results if you added handling for them
        const successfulResults = results.filter(r => r.status !== 'skipped');
        res.status(200).json({ status: 'success', message: 'BOQ adjustment data processed', results: successfulResults });
    } catch (err) {
        console.error("Database Insert Error (BOQ adjustment):", err);
        res.status(500).json({
            status: 'error',
            message: 'BOQ Adjustment Insertion Error - ' + err.message,
            sql: err.sql, // Include SQL if available
            errno: err.errno // Include error number
        });
    }
});

// Endpoint to check if structureId exists in boqadjustment
app.get('/check-boqadjustment/:structureId', async (req, res) => {
    const structureId = req.params.structureId;

    // Query to check for existence in boqadjustment
    try {
        const [results] = await connection.promise().query('SELECT COUNT(*) as count FROM boqadjustment WHERE structureId = ?', [structureId]);

        // Check if count is greater than 0
        const exists = results[0].count > 0;
        res.json({ exists });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: 'error', message: error.message });
    }
});



//-----------------------------------------------------------
// Route to fetch data for Land Use and Ownership Type summery
// API route to send data as JSON
//-----------------------------------------------------------
app.get("/getOwnershipData", async (req, res) => {
    const query = `
    SELECT
        \`sub_OwnType\` AS OwnershipType,
        \`landType\` AS LandUseType,
        COUNT(*) AS TotalPlots,
        SUM(tos_area) AS TotalArea
        FROM masterthrams
        GROUP BY \`sub_OwnType\`, \`landType\``;

    try {
        const [results] = await connection.promise().query(query);
        res.json(results); // Send data as JSON
    } catch (err) {
        console.error("Error fetching data:", err);
        return res.status(500).send("Database error");
    }
});
// ✅ Default Home Route (Consider if this is needed or if '/' should serve your index.html)
/*
app.get("/", (req, res) => {
    res.send("Welcome to the Land Ownership Summary App!");
});
*/

// Export summary Landownership Route
app.get("/exportOwnership/:format", async (req, res) => {
    const format = req.params.format;
    // Fetch data from the database
    const query = `
        SELECT
            sub_OwnType AS OwnershipType,
            landType AS LandUseType,
            COUNT(*) AS TotalPlots,
            SUM(tos_area) AS TotalArea
        FROM masterthrams
        GROUP BY sub_OwnType, landType`;

    try {
        const [results] = await connection.promise().query(query);

        if (format === "csv") {
            exportCSV(res, results);
        } else if (format === "excel") {
            await exportExcel(res, results);
        } else if (format === "pdf") {
            await exportPDF(res, results); // Use await for async PDF generation
        } else {
            res.status(400).send("Invalid export format");
        }
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).send("Database error");
    }
});
// Function to export CSV
function exportCSV(res, data) {
    const parser = new Parser();
    const csv = parser.parse(data);

    res.setHeader("Content-Disposition", "attachment; filename=ownership_data.csv");
    res.setHeader("Content-Type", "text/csv");
    res.send(csv);
}
// Function to export Excel
async function exportExcel(res, data) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Ownership Data");

    worksheet.columns = [
        { header: "Ownership Type", key: "OwnershipType", width: 20 },
        { header: "Land Use Type", key: "LandUseType", width: 20 },
        { header: "Total Plots", key: "TotalPlots", width: 15 },
        { header: "Total Area", key: "TotalArea", width: 15 }
    ];
    worksheet.addRows(data);
    res.setHeader("Content-Disposition", "attachment; filename=ownership_data.xlsx");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    await workbook.xlsx.write(res);
    res.end();
}
// Function to export PDF
async function exportPDF(res, data) { // Made async to handle async operations like stream
    const doc = new PDFDocument();
    const filePath = path.join(__dirname, "ownership_data.pdf");
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    doc.fontSize(16).text("Land Ownership Summary", { align: "center" });
    doc.moveDown();
    data.forEach(row => {
        doc.fontSize(12).text(`Ownership Type: ${row.OwnershipType}`);
        doc.text(`Land Use Type: ${row.LandUseType}`);
        doc.text(`Total Plots: ${row.TotalPlots}`);
        doc.text(`Total Area: ${row.TotalArea.toFixed(3)}\n`);
        doc.moveDown();
    });
    doc.end();

    // Wait for the stream to finish writing
    await new Promise((resolve, reject) => {
        stream.on('finish', resolve);
        stream.on('error', reject);
    });

    res.download(filePath, "ownership_data.pdf", (err) => {
        if (err) console.error("Error downloading PDF:", err);
        fs.unlink(filePath, (unlinkErr) => { // Use async unlink
            if (unlinkErr) console.error("Error deleting PDF:", unlinkErr);
        });
    });
}

//---------------------------------------------
// Route to fetch data for Fallow land summery
// API route to send data as JSON
//----------------------------------------------
app.get("/getFallowLandData", async (req, res) => {
    const query = `
            SELECT
                \`ms\`.\`landType\` AS \`LandType\`,
                COUNT(*) AS \`TotalPlots\`,
                SUM(\`ms\`.\`tos_area\`) AS \`TotalArea\`
            FROM \`land\` AS \`l\`
            JOIN \`masterthrams\` AS \`ms\`
                ON BINARY \`l\`.\`plotid\` = BINARY \`ms\`.\`PlotID\`
            WHERE \`l\`.\`fallow\` = 'Yes'
            GROUP BY \`ms\`.\`landType\`;
        `;

    try {
        const [results] = await connection.promise().query(query);
        res.json(results); // Send data as JSON
    } catch (err) {
        console.error("Error fetching data:", err);
        return res.status(500).send("Database error");
    }
});

//Fallow land summary export
app.get("/exportfallow/:format", async (req, res) => {
    const format = req.params.format;
    // Fetch data from the database
    const query = `
        SELECT
            ms.landType AS LandType,
            COUNT(*) AS TotalPlots,
            SUM(ms.tos_area) AS TotalArea
            FROM land l
            JOIN masterthrams ms ON BINARY l.plotid = BINARY ms.PlotID
            WHERE l.fallow = 'Yes'
            GROUP BY ms.landType;`;
    try {
        const [results] = await connection.promise().query(query);
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).send("Database error");
        }
        if (format === "csv") {
            exportCSVF(res, results);
        } else if (format === "excel") {
            await exportExcelF(res, results);
        } else if (format === "pdf") {
            await exportPDFF(res, results); // Use await for async PDF generation
        } else {
            res.status(400).send("Invalid export format");
        }
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).send("Database error");
    }
});
// Function to export Fallow CSV
function exportCSVF(res, data) {
    const parser = new Parser();
    const csv = parser.parse(data);
    res.setHeader("Content-Disposition", "attachment; filename=fallowland_data.csv");
    res.setHeader("Content-Type", "text/csv");
    res.send(csv);
}
// Function to export Excel
async function exportExcelF(res, data) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Fallow Land Data");
    worksheet.columns = [
        { header: "Land Type", key: "LandType", width: 20 },
        { header: "Total Plots", key: "TotalPlots", width: 15 },
        { header: "Total Area", key: "TotalArea", width: 15 }
    ];
    worksheet.addRows(data);
    res.setHeader("Content-Disposition", "attachment; filename=fallowland_data.xlsx");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    await workbook.xlsx.write(res);
    res.end();
}
// Function to export PDF
async function exportPDFF(res, data) { // Made async
    const doc = new PDFDocument();
    const filePath = path.join(__dirname, "fallow_data.pdf");
     const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(16).text("Fallow Land Summary", { align: "center" });
    doc.moveDown();

    data.forEach(row => {
        doc.text(`Land Type: ${row.LandType}`);
        doc.text(`Total Plots: ${row.TotalPlots}`);
        doc.text(`Total Area: ${row.TotalArea.toFixed(3)}\n`);
        doc.moveDown();
    });
    doc.end();

     await new Promise((resolve, reject) => { // Wait for stream
        stream.on('finish', resolve);
        stream.on('error', reject);
    });

    res.download(filePath, "fallow_data.pdf", (err) => {
        if (err) console.error("Error downloading PDF:", err);
        fs.unlink(filePath, (unlinkErr) => { // Use async unlink
            if (unlinkErr) console.error("Error deleting PDF:", unlinkErr);
        });
    });
}

//----------------------------------------------------------------------------------------------------------
// Define the API route to counts of landed property (structure, livestock, trees, fruits, crops and fodder)
//-----------------------------------------------------------------------------------------------------------
app.get("/getLandProperty", async (req, res) => {
    // Queries for fetching the relevant data
    const queries = {
        crops: "SELECT SUM(cropArea) AS total FROM crops",  // Total for Crops
        fruits: "SELECT count(fruitbearingCount) AS total FROM fruits", // Total for Fruits
        livestock: "SELECT count(livestockCount) AS total FROM livestock", // Total for Livestock
        fodder: "SELECT count(fodderCount) AS total, SUM(fodderArea) AS area FROM fodder", // Total for Fodder and Acres
    };
    const results = {};
    // Execute all queries and send response
    try {
        const cropsResult = await connection.promise().query(queries.crops);
        results.crops = cropsResult[0][0]?.total || 0; // Use optional chaining

        const fruitsResult = await connection.promise().query(queries.fruits);
        results.fruits = fruitsResult[0][0]?.total || 0;

        const livestockResult = await connection.promise().query(queries.livestock);
        results.livestock = livestockResult[0][0]?.total || 0;

        const fodderResult = await connection.promise().query(queries.fodder);
        results.fodder = {
            count: fodderResult[0][0]?.total || 0,
            area: fodderResult[0][0]?.area || 0
        };

        // Send the data to the frontend as a JSON response
        res.json(results);
    } catch (err) {
        console.error("Error fetching data:", err);
        res.status(500).send("Error fetching data: " + err); // Send specific error message
    }
});

//export Landed property
app.get("/exportlanded/:format", async (req, res) => {
    const format = req.params.format;

    // Fetch data from the database
    const queries = {
        crops: "SELECT SUM(cropArea) AS total FROM crops",  // Total for Crops
        fruits: "SELECT COUNT(fruitbearingCount) AS total FROM fruits", // Total for Fruits
        livestock: "SELECT COUNT(livestockCount) AS total FROM livestock", // Total for Livestock
        fodder: "SELECT COUNT(fodderCount) AS total, SUM(fodderArea) AS area FROM fodder" // Total for Fodder and Acres
    };

    const results = {};

    try {
        const cropsResult = await connection.promise().query(queries.crops);
        results.crops = cropsResult[0][0];

        const fruitsResult = await connection.promise().query(queries.fruits);
        results.fruits = fruitsResult[0][0];

        const livestockResult = await connection.promise().query(queries.livestock);
        results.livestock = livestockResult[0][0];

        const fodderResult = await connection.promise().query(queries.fodder);
        results.fodder = fodderResult[0][0];

        // Prepare the data structure for export
        const exportData = {
            crops: results.crops?.total || 0,
            fruits: results.fruits?.total || 0,
            livestock: results.livestock?.total || 0,
            fodderCount: results.fodder?.total || 0,
            fodderArea: results.fodder?.area || 0
        };

        // Export based on format
        if (format === "csv") {
            exportCSVL(res, exportData);
        } else if (format === "excel") {
            await exportExcelL(res, exportData);
        } else if (format === "pdf") {
            await exportPDFL(res, exportData); // Corrected function name
        } else {
            res.status(400).send("Invalid export format");
        }
    } catch (err) {
        console.error("Database query error:", err);
        res.status(500).send("Database error");
    }
});

// Function to export Landed CSV
function exportCSVL(res, data) {
    const parser = new Parser();
    const csvData = [
        { Crops: data.crops, Fruits: data.fruits, Livestock: data.livestock, Fodder: data.fodderCount, FodderArea: data.fodderArea }
    ];
    const csv = parser.parse(csvData);
    res.setHeader("Content-Disposition", "attachment; filename=landed_data.csv");
    res.setHeader("Content-Type", "text/csv");
    res.send(csv);
}

// Function to export Excel
async function exportExcelL(res, data) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Landed Property Data");
    worksheet.columns = [
        { header: "Crops", key: "crops", width: 20 },
        { header: "Fruits", key: "fruits", width: 15 },
        { header: "Livestock", key: "livestock", width: 15 },
        { header: "Fodder Count", key: "fodderCount", width: 15 },
        { header: "Fodder Area", key: "fodderArea", width: 15 }
    ];
    worksheet.addRow(data); // Add one row
    res.setHeader("Content-Disposition", "attachment; filename=landed_data.xlsx");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    await workbook.xlsx.write(res);
    res.end();
}

// Function to export PDF
async function exportPDFL(res, data) { // Renamed to avoid conflict
    const doc = new PDFDocument();
    const filePath = path.join(__dirname, "landed_data.pdf");
     const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(16).text("Landed Property Summary", { align: "center" });
    doc.moveDown();

    doc.text(`Crops: ${data.crops}`);
    doc.text(`Fruits: ${data.fruits}`);
    doc.text(`Livestock: ${data.livestock}`);
    doc.text(`Fodder Count: ${data.fodderCount}, Fodder Area: ${data.fodderArea}`);
    doc.moveDown();

    doc.end();

     await new Promise((resolve, reject) => { // Wait for stream
        stream.on('finish', resolve);
        stream.on('error', reject);
    });

    res.download(filePath, "landed_data.pdf", (err) => {
        if (err) console.error("Error downloading PDF:", err);
        fs.unlink(filePath, (unlinkErr) => { // Use async unlink
            if (unlinkErr) console.error("Error deleting PDF:", unlinkErr);
        });
    });
}

//---------------------------------------------------------
// API endpoint to get table counts to check data entered
//---------------------------------------------------------
// Corrected this endpoint to use the connection pool
app.get('/api/table-counts', async (req, res) => {
    let counts = {};

    try {
      const tables = [
        'compensation',
        'generalhouseholdinfo',
        'tenant',
        'land',
        'crops',
        'fruits',
        'livestock',
        'trees',
        'fodder'
      ];

      for (let table of tables) {
        const [result] = await connection.promise().query(`SELECT COUNT(*) as count FROM ${table}`);
        counts[table] = result[0]?.count || 0; // Use optional chaining
      }

      console.log('Counts:', counts); // Debugging output
      res.json(counts);
    } catch (err) {
      console.error(err);
      res.status(500).send('Error retrieving data');
    }
});


// get groupwise entered
app.get('/get-entry-count', async (req, res) => {
    const groupNo = req.query.groupNo;

    if (!groupNo) {
        return res.status(400).json({ status: 'error', message: 'Group number is required.' });
    }

    const combinedQuery = `
        SELECT
            ? AS groupNo,
            (SELECT COUNT(*) FROM compensation WHERE groupNo = ?) AS compensation_entries,
            (SELECT COUNT(*) FROM generalhouseholdinfo WHERE groupNo = ?) AS generalhouseholdinfo_entries,
            (SELECT COUNT(*) FROM tenant WHERE groupNo = ?) AS tenant_entries,
            (SELECT COUNT(*) FROM land WHERE groupNo = ?) AS land_entries,
            (SELECT COUNT(*) FROM crops WHERE groupNo = ?) AS crops_entries,
            (SELECT COUNT(*) FROM fruits WHERE groupNo = ?) AS fruits_entries,
            (SELECT COUNT(*) FROM livestock WHERE groupNo = ?) AS livestock_entries,
            (SELECT COUNT(*) FROM trees WHERE groupNo = ?) AS trees_entries,
            (SELECT COUNT(*) FROM fodder WHERE groupNo = ?) AS fodder_entries
    `;

    try {
        const [results] = await connection.promise().query(combinedQuery,
            [groupNo, groupNo, groupNo, groupNo, groupNo, groupNo, groupNo, groupNo, groupNo, groupNo]);

        if (results.length > 0) {
            res.json({
                status: 'success',
                groupNo: results[0].groupNo,
                compensation_entries: results[0].compensation_entries || 0,
                generalhouseholdinfo_entries: results[0].generalhouseholdinfo_entries || 0, // Corrected spelling
                tenant_entries: results[0].tenant_entries || 0,
                land_entries: results[0].land_entries || 0,
                crops_entries: results[0].crops_entries || 0,
                fruits_entries: results[0].fruits_entries || 0,
                livestock_entries: results[0].livestock_entries || 0,
                trees_entries: results[0].trees_entries || 0,
                fodder_entries: results[0].fodder_entries || 0
            });
        } else {
            res.json({ status: 'error', message: 'No entries found for the selected group number.' });
        }
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).json({ status: 'error', message: 'Database query error.' });
    }
});


//Map analysis section
// Endpoint to return boundary stats and shapefiles
// Function to read shapefile and convert to GeoJSON format

async function readShapefile(filePath) {
    // Check if the shapefile exists
    if (!fs.existsSync(filePath)) {
        // Log a warning or error if the file is expected but not found
        console.warn(`Shapefile not found at ${filePath}`);
        return null; // Return null or throw a specific error if the shapefile is mandatory
    }

    try {
        const source = await shapefile.open(filePath);
        const features = [];
        while (true) {
            const { done, value } = await source.read();
            if (done) {
                break;
            }
            features.push(value);
        }
        return {
            type: "FeatureCollection",
            features: features,
        };
    } catch (error) {
        console.error(`Error reading shapefile at ${filePath}:`, error.message);
        throw error; // Rethrow the error for higher level handling
    }
}

// Example endpoint to serve shapefile data (ensure paths are correct)
/*
app.get('/shapefile-data', async (req, res) => {
    try {
        const lhamidzhingkhabdy = await readShapefile("/Users/macbook/Documents/GMC/NodeJSWorkingFolder/Lhamidzhingkha/BDY/LhamoizhinkhaBDY.shp");
        const state = await readShapefile("/Users/macbook/Documents/GMC/NodeJSWorkingFolder/Lhamidzhingkha/State/Lhamoizhingkha_State.shp");
        const pvt = await readShapefile("/Users/macbook/Documents/GMC/NodeJSWorkingFolder/Lhamidzhingkha/Private/Lhamoizhingkha_Private.shp");

        res.json({
            lhamidzhingkhabdy,
            state,
            pvt
        });
    } catch (error) {
        console.error("Error serving shapefile data:", error);
        res.status(500).json({ message: "Error loading shapefile data" });
    }
});
*/


//***********************************************************/
//1 Phase Modules
//***********************************************************/
// Endpoint to get all details for a specific CID
// app.get('/fetch-compensationdetails/:cid', async (req, res) => {
//     const cid = req.params.cid;
// // Log the received cid
//     console.log('Received CID:', cid);

//     const queries = {
//         //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,landType, crop_cost FROM `1phasecrops` WHERE CID = ?',
//         fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,landType,fodder_cost  FROM `1phasefodder` WHERE CID = ?',
//         fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,landType,fruit_cost FROM `1phasefruits` WHERE owner_cid = ?',
//        // fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,landType,fodder_cost  FROM `1phasefodder` WHERE CID = ?',
//         //fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,landType,fruit_cost FROM `1phasefruits` WHERE owner_cid = ?',
//         //livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,landType, livestock_cost FROM `1phaselivestock` WHERE owner_cid = ?',
//         structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost FROM `1phasestructure` WHERE CID = ?',
//         trees: 'SELECT CID, ownerName, tree_plotid,TreeSpeciesLocal,TreeCount, tree_cost FROM `1phasetrees` WHERE CID = ?'
//     };

//     const results = {};

//     const promiseArray = Object.keys(queries).map(async key => {
//         try {
//             const [result] = await connection.promise().query(queries[key], [cid]);
//             results[key] = result;
//         } catch (error) {
//             console.error(`Error executing query for ${key}:`, error); // Log error details
//             throw error; // Re-throw the error to be caught by Promise.all's catch
//         }
//     });

//     try {
//         await Promise.all(promiseArray);
//         res.json(results);
//     } catch (error) {
//         // Log full error for debugging
//         console.error("Error fetching 1Phase data:", error);
//         res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
//     }
// });

//New fruits
app.get('/fetch-compensationdetailsnew/:cid', async (req, res) => {
    const cid = req.params.cid;

    console.log('Received CID:', cid);

    const queries = {
        // Adjusted queries with consistent field names
        //fodder: 'SELECT CID, ownerName, fodder_plotid, fodderType, fodderCount, fodder_cost, landType FROM `1phasefodder` WHERE CID = ?',
        fodder: `SELECT 
                    f.tcid, 
                    f.claimant, 
                    f.plotid, 
                    f.fodderTdkacc,
                    ft.fodder, 
                    f.fodderArea, 
                    f.fodderCount, 
                    f.Rate, 
                    f.Amount
                FROM fodder f
                left JOIN fodderrate ft ON f.fodderType = ft.id
                WHERE f.tcid = ?`,
       // fruits: 'SELECT owner_cid, ownerName, fruit_plotid, fruitType, countFruit, fruitYear, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc, fruit_cost FROM `1phasefruits` WHERE owner_cid = ?',
        
      //  fruits1: `
      //           SELECT 
      //               f.fruitTenantCID,
      //               f.claimant,
      //               f.plotid,
      //               f.fruitType,
      //               f.fruitbearingCount,
      //               f.fruitYear,
      //               f.friutOwnerTenant,
      //               f.fruitTenantcontact,
      //               f.fruitTenantDkacct,
      //               f.Rate,
      //               f.Amount,
      //               fr.fname
      //           FROM 
      //               fruits f
      //           JOIN 
      //               fruitsrate fr
      //           ON 
      //           f.fruitType = fr.ID
      //           WHERE 
      //               f.fruitTenantCID = ? and fruitType != 33`,

    fruits: `
                SELECT 
                f.cid,
                f.claimant,
                f.plotid,
                f.fruitType,
                f.yr0,
                f.yr1,
                f.yr2,
                f.yr3,
                f.yr4,
                f.yr5,
                f.contact,
                f.dk,
                f.Amount,
                fr.fname
            FROM fruitsNew f
            JOIN fruitsrate fr
                ON f.fruitType COLLATE utf8mb4_unicode_ci = fr.ID COLLATE utf8mb4_unicode_ci
            WHERE 
                f.cid COLLATE utf8mb4_unicode_ci = ?
                AND f.fruitType != 33;`,
                
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost FROM `1phasestructure` WHERE CID = ?',
       structures: `
                  SELECT 
            od.cid, 
            od.owner AS owner, 
            od.plotid, 
            sn.name AS structureName, 
            st.StructureType, 
            od.contact, 
            od.structureDescription,
            od.dkaccount, 
            od.enumerator,
            -- Convert 'NA' or null to 0
            COALESCE(NULLIF(boq.finalvaluestructure, 'NA'), 0) AS finalvaluestructure,
            COALESCE(NULLIF(qcg.costadjusted, 'NA'), 0) AS costadjusted
        FROM structure od
        LEFT JOIN structure sd ON od.plotid = sd.plotid
        LEFT JOIN structurename sn ON od.structureNameId = sn.id
        LEFT JOIN structuretype st ON od.structureTypeId = st.id
        LEFT JOIN boqadjustment boq ON od.structureid = boq.structureid
        LEFT JOIN specificationqcg qcg ON od.structureid = qcg.structureid
        WHERE od.cid = ?
        GROUP BY 
            od.cid, 
            od.owner, 
            od.plotid, 
            sn.name, 
            st.StructureType, 
            od.contact, 
            od.structureDescription,
            od.photopath, 
            od.enumerator;`,
        //trees: 'SELECT CID, ownerName, tree_plotid, TreeSpeciesLocal,TreeCount,SaplingCount,polesCount, tree_cost FROM `1phasetrees` WHERE CID = ?'
        trees: `SELECT 
        t.treeTenantcid,claimant, 
        t.treeTenantContact,
        t.treeTenantDKAcc, 
        t.plotid, 
        tt.treesLocalCommon,
        t.timberClass,treeNo,
        t.treerate,treeamt,
        t.saplingCount,
        t.saplingRate,
        t.saplingAmt,
        t.polesCount,
        t.polesRate,
        t.polesAmt, 
        t.GrandTotalAmount 
        FROM trees t
        JOIN treetype tt ON t.treesLocalCommon = tt.id
        WHERE treeTenantcid = ?`,
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const startTime = Date.now();
            const [result] = await connection.promise().query(queries[key], [cid]);
            const duration = Date.now() - startTime;
            console.log(`Query for ${key} took ${duration} ms`);
            results[key] = result;
            console.log(results);
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error);
            throw error;
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});


//Old fruits
app.get('/fetch-compensationdetailsold/:cid', async (req, res) => {
    const cid = req.params.cid;

    console.log('Received CID:', cid);

    const queries = {
        // Adjusted queries with consistent field names
        //fodder: 'SELECT CID, ownerName, fodder_plotid, fodderType, fodderCount, fodder_cost, landType FROM `1phasefodder` WHERE CID = ?',
        fodder: `SELECT 
                    f.tcid, 
                    f.claimant, 
                    f.plotid, 
                    f.fodderTdkacc,
                    ft.fodder, 
                    f.fodderArea, 
                    f.fodderCount, 
                    f.Rate, 
                    f.Amount
                FROM fodder f
                left JOIN fodderrate ft ON f.fodderType = ft.id
                WHERE f.tcid = ?`,
       // fruits: 'SELECT owner_cid, ownerName, fruit_plotid, fruitType, countFruit, fruitYear, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc, fruit_cost FROM `1phasefruits` WHERE owner_cid = ?',
        
       fruits: `
                SELECT 
                    f.fruitTenantCID,
                    f.claimant,
                    f.plotid,
                    f.fruitType,
                    f.fruitbearingCount,
                    f.fruitYear,
                    f.friutOwnerTenant,
                    f.fruitTenantcontact,
                    f.fruitTenantDkacct,
                    f.Rate,
                    f.Amount,
                    fr.fname
                FROM 
                    fruits f
                JOIN 
                    fruitsrate fr
                ON 
                f.fruitType = fr.ID
                WHERE 
                    f.fruitTenantCID = ? and fruitType != 33`,

    // fruits: `
    //             SELECT 
    //             f.cid,
    //             f.claimant,
    //             f.plotid,
    //             f.fruitType,
    //             f.yr0,
    //             f.yr1,
    //             f.yr2,
    //             f.yr3,
    //             f.yr4,
    //             f.yr5,
    //             f.contact,
    //             f.dk,
    //             f.Amount,
    //             fr.fname
    //         FROM fruitsNew f
    //         JOIN fruitsrate fr
    //             ON f.fruitType COLLATE utf8mb4_unicode_ci = fr.ID COLLATE utf8mb4_unicode_ci
    //         WHERE 
    //             f.cid COLLATE utf8mb4_unicode_ci = ?
    //             AND f.fruitType != 33;`,
                
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost FROM `1phasestructure` WHERE CID = ?',
       structures: `
                  SELECT 
            od.cid, 
            od.owner AS owner, 
            od.plotid, 
            sn.name AS structureName, 
            st.StructureType, 
            od.contact, 
            od.structureDescription,
            od.dkaccount, 
            od.enumerator,
            -- Convert 'NA' or null to 0
            COALESCE(NULLIF(boq.finalvaluestructure, 'NA'), 0) AS finalvaluestructure,
            COALESCE(NULLIF(qcg.costadjusted, 'NA'), 0) AS costadjusted
        FROM structure od
        LEFT JOIN structure sd ON od.plotid = sd.plotid
        LEFT JOIN structurename sn ON od.structureNameId = sn.id
        LEFT JOIN structuretype st ON od.structureTypeId = st.id
        LEFT JOIN boqadjustment boq ON od.structureid = boq.structureid
        LEFT JOIN specificationqcg qcg ON od.structureid = qcg.structureid
        WHERE od.cid = ?
        GROUP BY 
            od.cid, 
            od.owner, 
            od.plotid, 
            sn.name, 
            st.StructureType, 
            od.contact, 
            od.structureDescription,
            od.photopath, 
            od.enumerator;`,
        //trees: 'SELECT CID, ownerName, tree_plotid, TreeSpeciesLocal,TreeCount,SaplingCount,polesCount, tree_cost FROM `1phasetrees` WHERE CID = ?'
        trees: `SELECT 
        t.treeTenantcid,claimant, 
        t.treeTenantContact,
        t.treeTenantDKAcc, 
        t.plotid, 
        tt.treesLocalCommon,
        t.timberClass,treeNo,
        t.treerate,treeamt,
        t.saplingCount,
        t.saplingRate,
        t.saplingAmt,
        t.polesCount,
        t.polesRate,
        t.polesAmt, 
        t.GrandTotalAmount 
        FROM trees t
        JOIN treetype tt ON t.treesLocalCommon = tt.id
        WHERE treeTenantcid = ?`,
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const startTime = Date.now();
            const [result] = await connection.promise().query(queries[key], [cid]);
            const duration = Date.now() - startTime;
            console.log(`Query for ${key} took ${duration} ms`);
            results[key] = result;
            console.log(results);
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error);
            throw error;
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});


///new one
// app.post('/fetch-compensationdetails', async (req, res) => {
//     const { cid, aoi } = req.body; // accept cid and aoi from request body

//     console.log('Received CID:', cid, 'AoI:', aoi);

//     const aoiFilter = aoi ? ' AND aoi = ?' : '';

//     const queries = {
//         fodder: `SELECT 
//                     f.tcid, 
//                     f.claimant, 
//                     f.plotid, 
//                     f.fodderTdkacc,
//                     ft.fodder, 
//                     f.fodderArea, 
//                     f.fodderCount, 
//                     f.Rate, 
//                     f.Amount
//                 FROM fodder f
//                 LEFT JOIN fodderrate ft ON f.fodderType = ft.id
//                 WHERE f.tcid = ?${aoiFilter}`,
        
//         fruits1: `
//                 SELECT 
//                     f.fruitTenantCID,
//                     f.claimant,
//                     f.plotid,
//                     f.fruitType,
//                     f.fruitbearingCount,
//                     f.fruitYear,
//                     f.friutOwnerTenant,
//                     f.fruitTenantcontact,
//                     f.fruitTenantDkacct,
//                     f.Rate,
//                     f.Amount,
//                     fr.fname
//                 FROM 
//                     fruits f
//                 JOIN 
//                     fruitsrate fr ON f.fruitType = fr.ID
//                 WHERE 
//                     f.fruitTenantCID = ?${aoi ? ' AND f.aoi = ?' : ''} AND f.fruitType != 33`,

//         fruits2: `
//                 SELECT 
//                 f.cid,
//                 f.claimant,
//                 f.plotid,
//                 f.fruitType,
//                 f.yr0,
//                 f.yr1,
//                 f.yr2,
//                 f.yr3,
//                 f.yr4,
//                 f.yr5,
//                 f.contact,
//                 f.dk,
//                 f.Amount,
//                 fr.fname
//             FROM fruitsNew f
//             JOIN fruitsrate fr
//                 ON f.fruitType COLLATE utf8mb4_unicode_ci = fr.ID COLLATE utf8mb4_unicode_ci
//             WHERE 
//                 f.cid COLLATE utf8mb4_unicode_ci = ?${aoi ? ' AND f.aoi = ?' : ''} AND f.fruitType != 33`,

//         structures: `
//                   SELECT 
//             od.cid, 
//             od.owner AS owner, 
//             od.plotid, 
//             sn.name AS structureName, 
//             st.StructureType, 
//             od.contact, 
//             od.structureDescription,
//             od.dkaccount, 
//             od.enumerator,
//             -- Convert 'NA' or null to 0
//             COALESCE(NULLIF(boq.finalvaluestructure, 'NA'), 0) AS finalvaluestructure,
//             COALESCE(NULLIF(qcg.costadjusted, 'NA'), 0) AS costadjusted
//         FROM structure od
//         LEFT JOIN structure sd ON od.plotid = sd.plotid
//         LEFT JOIN structurename sn ON od.structureNameId = sn.id
//         LEFT JOIN structuretype st ON od.structureTypeId = st.id
//         LEFT JOIN boqadjustment boq ON od.structureid = boq.structureid
//         LEFT JOIN specificationqcg qcg ON od.structureid = qcg.structureid
//         WHERE od.cid = ?${aoi ? ' AND od.aoi = ?' : ''} 
//         GROUP BY od.cid, od.owner, od.plotid, sn.name, st.StructureType, od.contact, od.structureDescription, od.photopath, od.enumerator`,

//         trees: `
//         SELECT 
//         t.treeTenantcid, claimant, 
//         t.treeTenantContact,
//         t.treeTenantDKAcc, 
//         t.plotid, 
//         tt.treesLocalCommon,
//         t.timberClass, treeNo,
//         t.treerate, treeamt,
//         t.saplingCount,
//         t.saplingRate,
//         t.saplingAmt,
//         t.polesCount,
//         t.polesRate,
//         t.polesAmt, 
//         t.GrandTotalAmount 
//         FROM trees t
//         JOIN treetype tt ON t.treesLocalCommon = tt.id
//         WHERE t.treeTenantcid = ? ${aoi ? ' AND t.aoi = ?' : ''}`,
//     };

//     const paramsArray = [];

//     if (aoi) {
//         paramsArray.push([cid, aoi]);
//         paramsArray.push([cid, aoi]);
//         paramsArray.push([cid, aoi]);
//         paramsArray.push([cid, aoi]);
//         paramsArray.push([cid, aoi]);
//     } else {
//         paramsArray.push([cid]);
//         paramsArray.push([cid]);
//         paramsArray.push([cid]);
//         paramsArray.push([cid]);
//         paramsArray.push([cid]);
//     }

//     try {
//         // Fetch raw data
//         const [fodderResults] = await connection.promise().query(queries.fodder, paramsArray[0]);
//         const [fruits1Results] = await connection.promise().query(queries.fruits1, paramsArray[1]);
//         const [fruits2Results] = await connection.promise().query(queries.fruits2, paramsArray[2]);
//         const [structuresResults] = await connection.promise().query(queries.structures, paramsArray[3]);
//         const [treesResults] = await connection.promise().query(queries.trees, paramsArray[4]);

//         // Helper to sanitize string fields
//         const sanitizeString = (val) => (val === null || val === undefined ? '' : val);

//         // Prepare fruits array combining fruits1 and fruits2
//         const fruits = [
//             ...fruits1Results.map(i => ({
//                 fruitTenantCID: sanitizeString(i.fruitTenantCID),
//                 claimant: sanitizeString(i.claimant),
//                 plotid: sanitizeString(i.plotid),
//                 fname: sanitizeString(i.fname),
//                 fruitbearingCount: sanitizeString(i.fruitbearingCount),
//                 fruitYear: sanitizeString(i.fruitYear),
//                 friutOwnerTenant: sanitizeString(i.friutOwnerTenant),
//                 fruitTenantcontact: sanitizeString(i.fruitTenantcontact),
//                 fruitTenantDkacct: sanitizeString(i.fruitTenantDkacct),
//                 Rate: sanitizeString(i.Rate),
//                 Amount: i.Amount // keep as number for formatting
//             })),
//             ...fruits2Results.map(i => ({
//                 cid: sanitizeString(i.cid),
//                 claimant: sanitizeString(i.claimant),
//                 plotid: sanitizeString(i.plotid),
//                 fname: sanitizeString(i.fname),
//                 year0: sanitizeString(i.yr0),
//                 year1: sanitizeString(i.yr1),
//                 year2: sanitizeString(i.yr2),
//                 year3: sanitizeString(i.yr3),
//                 year4: sanitizeString(i.yr4),
//                 year5: sanitizeString(i.yr5),
//                 contact: sanitizeString(i.contact),
//                 dk: sanitizeString(i.dk),
//                 Amount: i.Amount // keep as number
//             }))
//         ];

//         // Send response with clean data
//         res.json({
//             fodder: fodderResults.map(i => ({
//                 tcid: sanitizeString(i.tcid),
//                 claimant: sanitizeString(i.claimant),
//                 plotid: sanitizeString(i.plotid),
//                 fodderTdkacc: sanitizeString(i.fodderTdkacc),
//                 fodder: sanitizeString(i.fodder),
//                 fodderArea: sanitizeString(i.fodderArea),
//                 fodderCount: sanitizeString(i.fodderCount),
//                 Rate: sanitizeString(i.Rate),
//                 Amount: i.Amount
//             })),
//             fruits: fruits,
//             structures: structuresResults.map(i => ({
//                 cid: sanitizeString(i.cid),
//                 owner: sanitizeString(i.owner),
//                 plotid: sanitizeString(i.plotid),
//                 contact: sanitizeString(i.contact),
//                 structure_name: sanitizeString(i.structureName),
//                 StructureType: sanitizeString(i.StructureType),
//                 structureDescription: sanitizeString(i.structureDescription),
//                 dkaccount: sanitizeString(i.dkaccount),
//                 finalvaluestructure: i.finalvaluestructure,
//                 costadjusted: i.costadjusted,
//                 enumerator: sanitizeString(i.enumerator)
//             })),
//             trees: treesResults.map(i => ({
//                 treeTenantcid: sanitizeString(i.treeTenantcid),
//                 claimant: sanitizeString(i.claimant),
//                 treeTenantContact: sanitizeString(i.treeTenantContact),
//                 treeTenantDKAcc: sanitizeString(i.treeTenantDKAcc),
//                 plotid: sanitizeString(i.plotid),
//                 treesLocalCommon: sanitizeString(i.treesLocalCommon),
//                 timberClass: sanitizeString(i.timberClass),
//                 treeNo: sanitizeString(i.treeNo),
//                 treerate: sanitizeString(i.treerate),
//                 treeamt: sanitizeString(i.treeamt),
//                 polesCount: sanitizeString(i.polesCount),
//                 polesRate: sanitizeString(i.polesRate),
//                 polesAmt: sanitizeString(i.polesAmt),
//                 saplingCount: sanitizeString(i.saplingCount),
//                 saplingRate: sanitizeString(i.saplingRate),
//                 saplingAmt: sanitizeString(i.saplingAmt),
//                 GrandTotalAmount: sanitizeString(i.GrandTotalAmount)
//             }))
//         });
//     } catch (err) {
//         console.error('Error fetching data:', err);
//         res.status(500).json({ status: 'error', message: 'Error fetching data' });
//     }
// });



//***********************************************************/
//1 Phase fruits Modules
//***********************************************************/
// Endpoint to get fruits details for a specific CID
app.get('/fetch-fruitsdetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, benificiary FROM `1phasecrops` WHERE CID = ?',
        //fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType ,benificiary FROM `1phasefodder` WHERE CID = ?',
        fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
        //livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType, benificiary FROM `1phaselivestock` WHERE owner_cid = ?',
        //structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost, benificiary FROM `1phasestructure` WHERE CID = ?',
        //trees: 'SELECT CID, ownerName, tree_plotid,TreeCount,tree_cost,benificiary FROM `1phasetrees` WHERE CID = ?'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key], [cid]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error); // Log error details
            throw error; // Re-throw the error to be caught by Promise.all's catch
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        // Log full error for debugging
        console.error("Error fetching 1Phase data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});


//**********************************************************************************/
// Report section
//**********************************************************************************/
//Landed properties report crops
// app.get('/fetch-compensationlandedproperties', async (req, res) => {
//     const queries = {
//         crops: 'SELECT owner_cid, ownerName, crop_plotid, cropType, cropArea, landType, cropTenantCID,contact,dkaccount,crop_cost FROM `1phasecrops` WHERE boundary != \'Buffer Only\' and sub_OwnType!=\'Government Institutions\'',
//         fodder: 'SELECT owner_cid, ownerName, fodder_plotid, fodderType, fodderCount,fodderArea, landType,fodderTenantcid, fodderTenantcontact,fodderTenantdkacc, fodder_cost FROM `1phasefodder` WHERE boundary != \'Buffer Only\'and sub_OwnType!=\'Government Institutions\'',
//         fruits: 'SELECT owner_cid, ownerName, fruit_plotid, fruitType, countFruit, fruitYear, landType, fruitTenantCID, fruitTenantContact,fruitTenantDkacc, fruit_cost FROM `1phasefruits` WHERE boundary != \'Buffer Only\' and sub_OwnType!=\'Government Institutions\'',
//         livestock: 'SELECT owner_cid, ownerName, livstock_plotid, livestockType, livestockCount, landType, livestock_cost FROM `1phaselivestock` WHERE boundary != \'Buffer Only\'',
//         structures: 'SELECT cid, ownerName, plotid, struct_sub_type,structureownercid,claimant,structureownercontact,structuredkacc,structure_cost FROM `1phasestructure`',
//         trees: 'SELECT CID, ownerName, tree_plotid, TreeCount,treeTenantcid,treeTenantcontact,treeTenantdkacc, tree_cost FROM `1phasetrees` WHERE boundary != \'Buffer Only\''
//     };

//     const results = {};

//     const promiseArray = Object.keys(queries).map(async key => {
//         try {
//             const [result] = await connection.promise().query(queries[key]);
//             results[key] = result;
//         } catch (error) {
//             console.error(`Error executing query for ${key}:`, error);
//             throw error;
//         }
//     });

//     try {
//         await Promise.all(promiseArray);
//         res.json(results);
//     } catch (error) {
//         console.error("Error fetching data:", error);
//         res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
//     }
// });
app.get('/fetch-compensationlandedproperties', async (req, res) => {
    const queries = {
        //crops: 'SELECT owner_cid, ownerName, crop_plotid, cropType, cropArea, landType, cropTenantCID,contact,dkaccount,crop_cost FROM `1phasecrops` WHERE boundary != \'Buffer Only\' and sub_OwnType!=\'Government Institutions\'',
        fodder: 'SELECT owner_cid, ownerName, fodder_plotid, fodderType, fodderCount,fodderArea, landType,fodderTenantcid, fodderTenantcontact,fodderTenantdkacc, fodder_cost FROM `fodder`',
        fruits: 'SELECT owner_cid, ownerName, fruit_plotid, fruitType, countFruit, fruitYear, landType, fruitTenantCID, fruitTenantContact,fruitTenantDkacc, fruit_cost FROM `fruits`',
        //livestock: 'SELECT owner_cid, ownerName, livstock_plotid, livestockType, livestockCount, landType, livestock_cost FROM `1phaselivestock` WHERE boundary != \'Buffer Only\'',
        structure: `SELECT DISTINCT
            od.plotid,
            od.cid,
            od.name AS owner_name,
            so.cid as scid,
            so.owner,
            od.contact,
            so.dkaccount,
            od.location,
            od.numberosStructures,
            od.groupNo,
            sn.name structure_name,
            sd.structureId,
            st.StructureType,
            sd.structureDescription,
            sd.photopath,
            specq.costadjusted AS spec_costadjusted,
            specq.nooffloors,
            specq.foundationplinth,
            specq.superstructure,
            specq.partitiowallfinish,
            specq.doorframesshutter,
            specq.windowsframesshutter,
            specq.flooringfinish,
            specq.ceilingfinish,
            specq.cornices,
            specq.roofingtruss,
            specq.electricalwiringfitting,
            specq.plumbingsanitaryfitting,
            specq.ratethetypefinishingprovided,
            specq.drainageplinthprotection,
            specq.height,
            specq.roomNo,
            specq.ageofStructure,
            specq.yearofconstruction,
            specq.economiclifespan,
            specq.itemCode AS spec_itemCode,
            specq.baseRate,
            specq.costindex,
            specq.deduction,
            specq.reasonfordeduction,
            specq.avRoomsize,
            specq.avroomsizefactor,
            specq.costadjusted,
            boqadj.finalvaluestructure
        FROM structureowner od
        LEFT JOIN structure so on od.plotid = so.plotid 
        INNER JOIN structure sd ON od.plotid = sd.plotid
        INNER JOIN structurename sn ON sd.structureNameId = sn.id
        INNER JOIN structuretype st ON sd.structureTypeId = st.id
        LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
        LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
        WHERE specq.structureId IS NOT NULL OR boqadj.structureId IS NOT NULL
        group by structureId
        ORDER BY so.plotid;`,
        trees: 'SELECT CID, ownerName, tree_plotid, TreeCount,treeTenantcid,treeTenantcontact,treeTenantdkacc, tree_cost FROM `trees`'
    };

    const results = {};

    const promiseArray = Object.keys(queries).map(async key => {
        try {
            const [result] = await connection.promise().query(queries[key]);
            results[key] = result;
        } catch (error) {
            console.error(`Error executing query for ${key}:`, error);
            throw error;
        }
    });

    try {
        await Promise.all(promiseArray);
        res.json(results);
    } catch (error) {
        console.error("Error fetching data:", error);
        res.status(500).json({ status: 'error', message: "An error occurred while fetching data" });
    }
});

// Endpoint to fetch all structure data
app.post('/fetch-data-all', async (req, res) => {
    try {
        const [rows] = await connection.promise().query(
            `SELECT
    od.plotid,
    od.cid,
    od.name AS owner_name,
    od.contact,
    od.numberosStructures,
    od.groupNo,
    sn.name structure_name,
    sd.structureId,
    st.StructureType,
    sd.structureDescription,
    sd.photopath,
    specq.costadjusted AS spec_costadjusted,
    specq.nooffloors,
    specq.foundationplinth,
    specq.superstructure,
    specq.partitiowallfinish,
    specq.doorframesshutter,
    specq.windowsframesshutter,
    specq.flooringfinish,
    specq.ceilingfinish,
    specq.cornices,
    specq.roofingtruss,
    specq.electricalwiringfitting,
    specq.plumbingsanitaryfitting,
    specq.ratethetypefinishingprovided,
    specq.drainageplinthprotection,
    specq.height,
    specq.roomNo,
    specq.ageofStructure,
    specq.yearofconstruction,
    specq.economiclifespan,
    specq.itemCode AS spec_itemCode,
    specq.baseRate,
    specq.costindex,
    specq.deduction,
    specq.reasonfordeduction,
    specq.avRoomsize,
    specq.avroomsizefactor,
    specq.costadjusted,
    boqadj.finalvaluestructure
FROM structureowner od
INNER JOIN structure sd ON od.plotid = sd.plotid
INNER JOIN structurename sn ON sd.structureNameId = sn.id
INNER JOIN structuretype st ON sd.structureTypeId = st.id
LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
WHERE specq.structureId IS NOT NULL OR boqadj.structureId IS NOT NULL;`
        );

        if (rows.length === 0) {
            return res.json({ status: 'error', message: 'No data found with cost adjusted information.' });
        }
        res.json({ status: 'success', data: rows });
    } catch (err) {
        console.error('Database error:', err);
        res.json({ status: 'error', message: 'Database error' });
    }
});

app.post('/fetch-report-all', async (req, res) => {
    try {
        const [rows] = await connection.promise().query(
    `SELECT DISTINCT
    od.plotid,
    od.cid,
    od.name AS owner_name,
    so.cid as scid,
    so.owner,
    od.contact,
    so.dkaccount,
    so.AoI,
    od.location,
    od.numberosStructures,
    od.groupNo,
    sn.name structure_name,
    sd.structureId,
    st.StructureType,
    sd.structureDescription,
    sd.photopath,
    specq.costadjusted AS spec_costadjusted,
    specq.nooffloors,
    specq.foundationplinth,
    specq.superstructure,
    specq.partitiowallfinish,
    specq.doorframesshutter,
    specq.windowsframesshutter,
    specq.flooringfinish,
    specq.ceilingfinish,
    specq.cornices,
    specq.roofingtruss,
    specq.electricalwiringfitting,
    specq.plumbingsanitaryfitting,
    specq.ratethetypefinishingprovided,
    specq.drainageplinthprotection,
    specq.height,
    specq.roomNo,
    specq.ageofStructure,
    specq.yearofconstruction,
    specq.economiclifespan,
    specq.itemCode AS spec_itemCode,
    specq.baseRate,
    specq.costindex,
    specq.deduction,
    specq.reasonfordeduction,
    specq.avRoomsize,
    specq.avroomsizefactor,
    specq.costadjusted,
    boqadj.finalvaluestructure
FROM structureowner od
LEFT JOIN structure so on od.plotid= so.plotid 
INNER JOIN structure sd ON od.plotid = sd.plotid
INNER JOIN structurename sn ON sd.structureNameId = sn.id
INNER JOIN structuretype st ON sd.structureTypeId = st.id
LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
WHERE specq.structureId IS NOT NULL OR boqadj.structureId IS NOT NULL
group by structureId
order by so.plotid;`
        );

        if (rows.length === 0) {
            return res.json({ status: 'error', message: 'No report data found with cost adjusted information.' });
        }
        res.json({ status: 'success', data: rows });
    } catch (err) {
        console.error('Database error:', err);
        res.json({ status: 'error', message: 'Database error' });
    }
});

//**********************************************************************************/
// Report section
//**********************************************************************************/
// Endpoint to fetch single owner structure data
app.post('/fetch-data-owner', async (req, res) => {

    const { cid } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    
    try {
        // Using connection.promise() with await
        // ... (previous code)

const [rows] = await connection.promise().query(
    `SELECT DISTINCT
        od.plotid,
        od.cid,
        od.name AS owner_name,
        od.contact,
        od.location,
        od.numberosStructures,
        od.groupNo,
        sn.name,
        sd.structureId,
        st.StructureType,
        sd.structureDescription,
        sd.photopath,
        -- Data from methodqcgarea (e.g., for areaNo, length, width, calculatedarea)
        mq.areaNo,
        mq.length,
        mq.\`no\`, -- Assuming 'no' is a column in methodqcgarea
        mq.width,
        mq.calculatedarea,
        -- Data from specificationqcg
        specq.costadjusted,
        -- Data from boqadjustment
        boqadj.finalvaluestructure
    FROM structureowner od
    LEFT JOIN structure sd ON od.plotid = sd.plotid
    LEFT JOIN structurename sn ON sd.structureNameId = sn.id
    LEFT JOIN structuretype st ON sd.structureTypeId = st.id
    LEFT JOIN (
        SELECT
            mq1.*
        FROM methodqcgarea mq1
        INNER JOIN (
            SELECT structureId, MAX(areaNo) AS maxAreaNo
            FROM methodqcgarea
            GROUP BY structureId
        ) mq2 ON mq1.structureId = mq2.structureId AND mq1.areaNo = mq2.maxAreaNo
    ) mq ON sd.structureId = mq.structureId
    LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
    LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
    WHERE od.cid = ?;`, [cid] // Use the parameterized approach
);

// ... (rest of the code)

        if (rows.length === 0) {
            return res.json({ status: 'error', message: 'No data found with cost adjusted information.' });
        }
        res.json({ status: 'success', data: rows });
    } catch (err) {
        console.error('Database error:', err);
        res.json({ status: 'error', message: 'Database error' });
    }
});

app.post('/fetch-report-owner', async (req, res) => {
    const { cid } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    try {
// ... (previous code)

const [rows] = await connection.promise().query(
    `SELECT DISTINCT
        od.plotid,
        od.cid,
        od.name AS owner_name,
        od.contact,
        od.location,
        od.numberosStructures,
        od.groupNo,
        sn.name,
        sd.structureId,
        st.StructureType,
        sd.structureDescription,
        sd.photopath,
        -- Data from methodqcgarea (e.g., for areaNo, length, width, calculatedarea)
        mq.areaNo,
        mq.length,
        mq.\`no\`, -- Assuming 'no' is a column in methodqcgarea
        mq.width,
        mq.calculatedarea,
        -- Data from specificationqcg
        specq.costadjusted,
        -- Data from boqadjustment
        boqadj.finalvaluestructure
    FROM structureowner od
    LEFT JOIN structure sd ON od.plotid = sd.plotid
    LEFT JOIN structurename sn ON sd.structureNameId = sn.id
    LEFT JOIN structuretype st ON sd.structureTypeId = st.id
    LEFT JOIN (
        SELECT
            mq1.*
        FROM methodqcgarea mq1
        INNER JOIN (
            SELECT structureId, MAX(areaNo) AS maxAreaNo
            FROM methodqcgarea
            GROUP BY structureId
        ) mq2 ON mq1.structureId = mq2.structureId AND mq1.areaNo = mq2.maxAreaNo
    ) mq ON sd.structureId = mq.structureId
    LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
    LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
    WHERE od.cid = ?;`, [cid] // Use the parameterized approach
);

// ... (rest of the code)
        if (rows.length === 0) {
            return res.json({ status: 'error', message: 'No report data found with cost adjusted information.' });
        }
        res.json({ status: 'success', data: rows });
    } catch (err) {
        console.error('Database error:', err);
        res.json({ status: 'error', message: 'Database error' });
    }
});
//************************************************************************************/
// Endpoint to fetch structure data based on CID for Individual Building Report QCG
//************************************************************************************/
app.post('/fetch-data-IB', async (req, res) => {
    const { cid } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    // Your SQL query - Modified to include all specq fields
    const sql = `        
           SELECT DISTINCT
                od.plotid,
                od.cid as lcid,
                od.name,
                so.cid AS scid,
                so.owner AS owner_name,
                od.contact,
				od.numberosStructures,
				od.groupNo,
				so.dkaccount,
                sn.name AS structure_name,
                sd.structureId,
                st.StructureType,
                sd.structureDescription,
                sd.photopath,
                -- Data from methodqcgarea for all records
                mq.areaNo,
                mq.length,
                mq.\`no\`,
                mq.width,
                mq.calculatedarea,
                -- Data from specificationqcg
                specq.costadjusted,
                specq.nooffloors,
                specq.foundationplinth,
                specq.superstructure,
                specq.partitiowallfinish,
                specq.doorframesshutter,
                specq.windowsframesshutter,
                specq.flooringfinish,
                specq.ceilingfinish,
                specq.cornices,
                specq.roofingtruss,
                specq.electricalwiringfitting,
                specq.plumbingsanitaryfitting,
                specq.ratethetypefinishingprovided,
                specq.drainageplinthprotection,
                specq.totarea,
                specq.height,
                specq.roomNo,
                specq.ageofStructure,
                specq.yearofconstruction,
                specq.economiclifespan,
                specq.itemCode,
                specq.baseRate,
                specq.costindex,
                specq.deduction,
                specq.reasonfordeduction,
                specq.avRoomsize,
                specq.avroomsizefactor,
                specq.structureCost,
                specq.costadjusted

            FROM structureowner od
			left join structure so on od.plotid= so.plotid 
            LEFT JOIN structure sd ON od.plotid = sd.plotid
            LEFT JOIN structurename sn ON sd.structureNameId = sn.id
            LEFT JOIN structuretype st ON sd.structureTypeId = st.id
            LEFT JOIN methodqcgarea mq ON sd.structureId = mq.structureId
            INNER JOIN specificationqcg specq ON sd.structureId = specq.structureId
            LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
            WHERE od.cid =? 
            group by mq.id
                `;

    try {
        const [results] = await connection.promise().query(sql, [cid]);

        if (results.length === 0) {
            return res.status(404).json({ message: 'No data found for this CID.' });
        }

        // Since you want to display data grouped by owner and then structures,
        // and your query returns multiple rows per owner if they have multiple structures,
        // we can group the results by owner and then list structures.
        const ownerData = {
            plotid: results[0].plotid,
            lcid: results[0].lcid,
            name:results[0].name,
            scid:results[0].scid,
            owner_name: results[0].owner_name,
            contact: results[0].contact,
            dkaccount: results[0].dkaccount,
            numberosStructures: results[0].numberosStructures,
            groupNo: results[0].groupNo,
            structures: []
        };

        results.forEach(row => {
            ownerData.structures.push({
                structureId: row.structureId,
                structure_name: row.structure_name,
                StructureType: row.StructureType,
                structureDescription: row.structureDescription,
                photopath: row.photopath,
                // Latest area data
                areaNo: row.areaNo,
                length: row.length,
                no: row.no, // Assuming 'no' is the column name
                width: row.width,
                calculatedarea: row.calculatedarea,
                // Specification data - added all fields
                costadjusted: row.costadjusted,
                nooffloors: row.nooffloors,
                foundationplinth: row.foundationplinth,
                superstructure: row.superstructure,
                partitiowallfinish: row.partitiowallfinish,
                doorframesshutter: row.doorframesshutter,
                windowsframesshutter: row.windowsframesshutter,
                flooringfinish: row.flooringfinish,
                ceilingfinish: row.ceilingfinish,
                cornices: row.cornices,
                roofingtruss: row.roofingtruss,
                electricalwiringfitting: row.electricalwiringfitting,
                plumbingsanitaryfitting: row.plumbingsanitaryfitting,
                ratethetypefinishingprovided: row.ratethetypefinishingprovided,
                drainageplinthprotection: row.drainageplinthprotection,
                totarea: row.totarea,
                height: row.height,
                roomNo: row.roomNo,
                ageofStructure: row.ageofStructure,
                yearofconstruction: row.yearofconstruction,
                economiclifespan: row.economiclifespan,
                itemCode: row.itemCode,
                baseRate: row.baseRate,
                costindex: row.costindex,
                deduction: row.deduction,
                reasonfordeduction: row.reasonfordeduction,
                avRoomsize: row.avRoomsize,
                avroomsizefactor: row.avroomsizefactor,
                structureCost: row.structureCost
            });
        });
        res.json(ownerData);
    } catch (err) {
        console.error('Error executing query:', err);
        return res.status(500).json({ error: 'Error fetching data' });
    }
});

//************************************************************************************/
// Endpoint to fetch structure data based on CID for Individual Building Report QCG
//************************************************************************************/
app.post('/fetch-data-IB-boq', async (req, res) => {
    const { cid } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    const sql = `
        SELECT DISTINCT
            od.plotid,
            od.cid,
            od.name AS owner_name,
            od.contact,
            od.numberosStructures,
            od.groupNo,
            sn.name AS structure_name,
            sd.structureId,
            st.StructureType,
            sd.structureDescription,
            sd.photopath,
            -- Data from methodbillofqty
            mb.height,
            mb.itemCode,
            mb.length,
            mb.\`no\`,
            mb.qty,
            mb.rate,
            mb.unit,
            mb.width,
            mb.total,
            mb.remarks,
            -- Data from boqadjustment
            boqadj.costindex,
            boqadj.deduction,
            boqadj.electricalworks,
            boqadj.reasondeduction,
            boqadj.totalcost,
            boqadj.finalvaluestructure
        FROM structureowner od
        LEFT JOIN structure sd ON od.plotid = sd.plotid
        LEFT JOIN structurename sn ON sd.structureNameId = sn.id
        LEFT JOIN structuretype st ON sd.structureTypeId = st.id
        LEFT JOIN methodbillofqty mb ON sd.structureId = mb.structureId
        INNER JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
        WHERE od.cid = ?
    `;

    try {
        const [results] = await connection.promise().query(sql, [cid]);

        if (results.length === 0) {
            return res.status(404).json({ message: 'No data found for this CID.' });
        }

        const ownerData = {
            plotid: results[0].plotid,
            cid: results[0].cid,
            owner_name: results[0].owner_name,
            contact: results[0].contact,
            numberosStructures: results[0].numberosStructures,
            groupNo: results[0].groupNo,
            structures: []
        };

        results.forEach(row => {
            ownerData.structures.push({
                structureId: row.structureId,
                structure_name: row.structure_name,
                StructureType: row.StructureType,
                structureDescription: row.structureDescription,
                photopath: row.photopath,
                itemCode: row.itemCode,
                height: row.height,
                length: row.length,
                no: row.no,
                width: row.width,
                unit: row.unit,
                qty: row.qty,
                rate: row.rate,
                total: row.total,
                remarks:row.remarks,
                // Specification fields
                costindex: row.costindex,
                deduction: row.deduction,
                electricalworks: row.electricalworks,
                reasondeduction: row.reasondeduction,
                totalcost: row.totalcost,
                finalvaluestructure: row.finalvaluestructure
            });
        });

        res.json(ownerData);
    } catch (err) {
        console.error('Error executing query:', err);
        return res.status(500).json({ error: 'Error fetching data' });
    }
});

//BoQ detailed report
// API route to fetch data based on CID
app.get('/api/getStructureData-BoQ', async (req, res) => {
  const { cid } = req.query; // <-- fix here
  console.log('cid:', cid);
  if (!cid) {
    return res.status(400).json({ error: 'CID is required' });
  }
    const sql = `
                SELECT DISTINCT
                    od.plotid,
                    od.cid,
                    od.name AS owner_name,
                    od.contact,
                    od.numberosStructures,
                    od.groupNo,
                    sn.name AS structure_name,
                    sd.structureId,
                    st.StructureType,
                    sd.structureDescription,
                    sd.photopath,
                    mb.id,
                    mb.itemCode,
                    mb.unit,
                    mb.no,
                    mb.length,
                    mb.width,
                    mb.height,
                    mb.qty,
                    mb.rate,
                    mb.total,
                    mb.remarks,
                    boqadj.costindex,
                    boqadj.deduction,
                    boqadj.electricalworks,
                    boqadj.reasondeduction,
                    boqadj.totalcost,
                    boqadj.finalvaluestructure
                FROM structureowner od
                INNER JOIN structure sd ON od.plotid = sd.plotid
                INNER JOIN structurename sn ON sd.structureNameId = sn.id
                INNER JOIN structuretype st ON sd.structureTypeId = st.id
                LEFT JOIN methodbillofqty mb ON sd.structureId = mb.structureId
                LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
                WHERE od.cid =?
                AND (
                    mb.itemCode IS NOT NULL
                    AND mb.unit IS NOT NULL
                    AND mb.no IS NOT NULL
                    AND mb.length IS NOT NULL
                    AND mb.width IS NOT NULL
                    AND mb.height IS NOT NULL
                    AND mb.qty IS NOT NULL
                    AND mb.rate IS NOT NULL
                    AND mb.total IS NOT NULL
                );
    `;

    try {
        const [results] = await connection.promise().query(sql, [cid]);

        if (results.length === 0) {
            return res.status(404).json({ message: 'No data found for this CID.' });
        }
        const ownerData = {
            plotid: results[0].plotid,
            cid: results[0].cid,
            owner_name: results[0].owner_name,
            contact: results[0].contact,
            numberosStructures: results[0].numberosStructures,
            groupNo: results[0].groupNo,
            structures: []
        };

        results.forEach(row => {
            ownerData.structures.push({
                structureId: row.structureId,
                structure_name: row.structure_name,
                StructureType: row.StructureType,
                structureDescription: row.structureDescription,
                photopath: row.photopath,
                itemCode: row.itemCode,
                height: row.height,
                length: row.length,
                no: row.no,
                width: row.width,
                unit: row.unit,
                qty: row.qty,
                rate: row.rate,
                total: row.total,
                remarks:row.remarks,
                // Specification fields
                costindex: row.costindex,
                deduction: row.deduction,
                electricalworks: row.electricalworks,
                reasondeduction: row.reasondeduction,
                totalcost: row.totalcost,
                finalvaluestructure: row.finalvaluestructure
            });
        });

        res.json(ownerData);
    } catch (err) {
        console.error('Error executing query:', err);
        return res.status(500).json({ error: 'Error fetching data' });
    }
});

// API to fetch adjustment info for multiple structureids
app.get('/api/getBoqAdjustment1', async (req, res) => {
  const { structureid } = req.query;
  if (!structureid) {
    return res.status(400).json({ message: 'structureid is required' });
  }

  // Parse comma-separated IDs into array
  const ids = structureid.split(',').map(id => id.trim());

  try {
    const [rows] = await pool.query(
      `SELECT * FROM boqadjustment WHERE structureid IN (${ids.map(() => '?').join(',')}) AND 
       (electricalworks IS NOT NULL OR costindex IS NOT NULL OR deduction IS NOT NULL)`,
      ids
    );
    res.json(rows); // return array of adjustments
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// API to get adjustment data for multiple structure IDs
// API to get adjustment data for multiple structure IDs using GET
app.get('/api/getBoqAdjustment2', async (req, res) => {
  const structureIdsParam = req.query.structureIds;

  if (!structureIdsParam) {
    return res.status(400).json({ message: 'structureIds query parameter required' });
  }

  const structureIds = structureIdsParam.split(',');

  if (structureIds.length === 0) {
    return res.status(400).json({ message: 'structureIds array required' });
  }

  try {
    const placeholders = structureIds.map(() => '?').join(', ');
    const [rows] = await executeQuery(
      `SELECT * FROM boqadjustment WHERE structureid IN (${placeholders})`,
      structureIds
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Database error' });
  }
});

function executeQuery(query, params) {
  return new Promise((resolve, reject) => {
    pool.execute(query, params, (err, results, fields) => {
      if (err) reject(err);
      else resolve([results, fields]);
    });
  });
}

//adjustment details
app.get('/api/getBoqAdjustment', async (req, res) => {
  const structureIdsParam = req.query.structureIds;

  if (!structureIdsParam) {
    return res.status(400).json({ message: 'structureIds query parameter required' });
  }

  const structureIds = structureIdsParam.split(',');

  if (structureIds.length === 0) {
    return res.status(400).json({ message: 'structureIds array required' });
  }

  try {
    const placeholders = structureIds.map(() => '?').join(', ');
    const [rows] = await executeQuery(
      `SELECT * FROM boqadjustment WHERE structureid IN (${placeholders})`,
      structureIds
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Database error' });
  }
});

// BoQ details for a single structureId
app.get('/api/editBoQ', async (req, res) => {
  const structureId = req.query.structureId;
  if (!structureId) {
    return res.status(400).json({ message: 'structureId query parameter required' });
  }

  try {
    const [rows] = await executeQuery(
      `SELECT * FROM methodbillofqty WHERE structureid = ?`,
      [structureId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Database error' });
  }
});

// Edit Structure details for a single structureId
app.get('/api/editstructureOwner', async (req, res) => {
  const structureId = req.query.structureId;
  console.log('Received data:', req, res);
  if (!structureId) {
    return res.status(400).json({ message: 'structureId query parameter required' });
  }

  try {
    const [rows] = await executeQuery(
      `SELECT * FROM structure WHERE structureId = ?`,
      [structureId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Database error' });
  }
});


// // update API
// app.get('/api/editBoQ', async (req, res) => {
//   const { structureId } = req.query;
//   try {
//     const [rows] = await promisePool.execute(
//       'SELECT * FROM methodbillofqty WHERE structureid = ?',
//       [structureId]
//     );
//     res.json(rows);
//   } catch (err) {
//     console.error('Fetch error:', err);
//     res.status(500).json({ error: 'Database error' });
//   }
// });

// Your update route
// app.post('/api/updateBoQ', async (req, res) => {
//   const { id, ...fields } = req.body;

//   console.log('Received update data:', req.body);

//   if (!id) {
//     return res.status(400).json({ error: 'ID is required' });
//   }

//   // List of allowed fields
//   const allowedFields = [
//     'structureid', 'itemCode', 'unit', 'no', 'length', 'width', 'height',
//     'qty', 'rateold', 'rate', 'total', 'remarks'
//   ];

//   // Build SET clause dynamically
//   const setClauses = [];
//   const params = [];

//   allowedFields.forEach(field => {
//     if (fields[field] !== undefined) {
//       setClauses.push(`${field} = ?`);
//       params.push(fields[field]);
//     }
//   });

//   if (setClauses.length === 0) {
//     return res.status(400).json({ error: 'No fields to update' });
//   }

//   // Add the id at the end for WHERE clause
//   params.push(id);

//   const sql = `
//     UPDATE methodbillofqty
//     SET ${setClauses.join(', ')}
//     WHERE id = ?
//   `;

//   try {
//     const [result] = await promisePool.execute(sql, params);
//     console.log('SQL executed, affected rows:', result.affectedRows);

//     if (result.affectedRows === 0) {
//       return res.status(404).json({ error: 'Record not found' });
//     }

//     res.json({ message: 'Update successful' });
//   } catch (err) {
//     console.error('Database update error:', err);
//     res.status(500).json({ 
//       error: 'Database error', 
//       details: err.message || err.sqlMessage || err 
//     });
//   }
// });

app.post('/api/updateBoQ', async (req, res) => {
  const { id, ...fields } = req.body;

  console.log('Received update data:', req.body);

  if (!id) {
    return res.status(400).json({ error: 'ID is required' });
  }

  // Map frontend keys to database column names
  const fieldMap = {
    id:'id',
    structureId: 'structureId',   // assuming your DB columns are snake_case
    itemCode: 'itemCode',
    unit: 'unit',
    no: 'no',
    length: 'length',
    width: 'width',
    height: 'height',
    qty: 'qty',
    rateold: 'rateold',
    rate: 'rate',
    total: 'total',
    remarks: 'remarks'
  };

  // Allowed fields based on the above map
  const allowedFields = Object.keys(fieldMap);

  // Build SET clause
  const setClauses = [];
  const params = [];

  allowedFields.forEach(frontendKey => {
    if (fields[frontendKey] !== undefined) {
      const dbField = fieldMap[frontendKey];
      setClauses.push(`${dbField} = ?`);
      params.push(fields[frontendKey]);
    }
  });

  if (setClauses.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  // Add id for WHERE clause
  params.push(id);

  const sql = `
    UPDATE methodbillofqty
    SET ${setClauses.join(', ')}
    WHERE id = ?
  `;

  try {
    const [result] = await promisePool.execute(sql, params);
    console.log('SQL executed, affected rows:', result.affectedRows);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Record not found' });
    }

    res.json({ message: 'Update successful' });
  } catch (err) {
    console.error('Database update error:', err);
    res.status(500).json({ 
      error: 'Database error', 
      details: err.message || err.sqlMessage || err 
    });
  }
});


//Update structure details
// app.post('/api/updatestructure', async (req, res) => {
//   const { structureId, ...fields } = req.body;

//   console.log('Received update data:', req.body);

//   if (!structureId) {
//     return res.status(400).json({ error: 'structureId is required' });
//   }

//   // Map frontend keys to database column names
//   const fieldMap = {
//     structureId:'structureId',
//     structureNameId: 'structureNameId',   // assuming your DB columns are snake_case
//     plotid: 'plotid',
//     owner: 'owner',
//     cid: 'cid',
//     dkaccount: 'dkaccount',
//     contact: 'contact',
//     structureTypeId: 'structureTypeId',
//     structureDescription: 'structureDescription',
//     photopath: 'photopath',
//     enumerator: 'enumerator',
//     AoI: 'AoI',
   
//   };

//   // Allowed fields based on the above map
//   const allowedFields = Object.keys(fieldMap);

//   // Build SET clause
//   const setClauses = [];
//   const params = [];

//   allowedFields.forEach(frontendKey => {
//     if (fields[frontendKey] !== undefined) {
//       const dbField = fieldMap[frontendKey];
//       setClauses.push(`${dbField} = ?`);
//       params.push(fields[frontendKey]);
//     }
//   });

//   if (setClauses.length === 0) {
//     return res.status(400).json({ error: 'No fields to update' });
//   }

//   // Add id for WHERE clause
//   params.push(structureId);
//   const sql = `
//     UPDATE structure
//     SET ${setClauses.join(', ')}
//     WHERE structureId = ?
//   `;

//   try {
//     const [result] = await promisePool.execute(sql, params);
//     console.log('SQL executed, affected rows:', result.affectedRows);

//     if (result.affectedRows === 0) {
//       return res.status(404).json({ error: 'Record not found' });
//     }

//     res.json({ message: 'Update successful' });
//   } catch (err) {
//     console.error('Database update error:', err);
//     res.status(500).json({ 
//       error: 'Database error', 
//       details: err.message || err.sqlMessage || err 
//     });
//   }
// });
// const multer = require('multer');
// const path = require('path');

// Configure multer for file uploads
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, 'uploads/'); // ensure this directory exists
//   },
//   filename: function (req, file, cb) {
//     const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
//     cb(null, 'photo-' + uniqueSuffix + path.extname(file.originalname));
//   }
// });

//const upload = multer({ storage });

// Combined upload and update route
// app.post('/api/uploadAndUpdate', upload.single('photo'), async (req, res) => {
//   const { structureId, plotid, ...fields } = req.body;

//   console.log('Received data:', req.body);
//   console.log('File:', req.file);

//   if (!structureId) {
//     return res.status(400).json({ error: 'structureId is required' });
//   }

//   // Map frontend keys to database column names
//   const fieldMap = {
//     structureNameId: 'structureNameId',
//     plotid: 'plotid',
//     owner: 'owner',
//     cid: 'cid',
//     dkaccount: 'dkaccount',
//     contact: 'contact',
//     structureTypeId: 'structureTypeId',
//     structureDescription: 'structureDescription',
//     photopath: 'photopath',
//     enumerator: 'enumerator',
//     AoI: 'AoI',
//   };

//   // Build SET clause
//   const setClauses = [];
//   const params = [];

//   // If a new photo was uploaded, set photopath
//   if (req.file) {
//     // Assuming you store the relative path or URL
//     const photoPath = req.file.path; // or process as needed
//     fields.photopath = photoPath;
//   }

//   // Add fields to update
//   Object.keys(fieldMap).forEach(frontendKey => {
//     if (fields[frontendKey] !== undefined) {
//       const dbField = fieldMap[frontendKey];
//       setClauses.push(`${dbField} = ?`);
//       params.push(fields[frontendKey]);
//     }
//   });

//   if (setClauses.length === 0) {
//     return res.status(400).json({ error: 'No fields to update' });
//   }

//   // Add structureId for WHERE clause
//   params.push(structureId);

//   const sql = `
//     UPDATE structure
//     SET ${setClauses.join(', ')}
//     WHERE structureId = ?
//   `;

//   try {
//     const [result] = await promisePool.execute(sql, params);
//     console.log('SQL executed, affected rows:', result.affectedRows);

//     if (result.affectedRows === 0) {
//       return res.status(404).json({ error: 'Record not found' });
//     }

//     res.json({ message: 'Update successful', photopath: fields.photopath || null });
//   } catch (err) {
//     console.error('Database update error:', err);
//     res.status(500).json({ 
//       error: 'Database error', 
//       details: err.message || err.sqlMessage || err 
//     });
//   }
// });
const uploadDir010 = path.resolve(__dirname, 'uploads');
fs.mkdirSync(uploadDir010, { recursive: true });

const storage010 = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir010),
  filename: (req, file, cb) => {
    // Never derive the stored filename from request fields or originalname.
    cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  }
});

const upload010 = multer({
  storage,
  limits: {
    files: 1,
    fileSize: 5 * 1024 * 1024 // adjust as needed
  },
  fileFilter: (req, file, cb) => {
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    cb(null, allowed.has(file.mimetype));
  }
});

//Checking login and valid structure ID in structure Table
function requireLogin(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Login required' });
  }
  next();
}

// async function requireStructureAccess(req, res, next) {
//   try {
//     const { structureId } = req.body;

//     if (!/^\d+$/.test(String(structureId || ''))) {
//       return res.status(400).json({ error: 'Invalid structureId' });
//     }

//     // Replace this query/condition with your actual ownership or role rules.
//     const [rows] = await promisePool.execute(
//       'SELECT structureId FROM structure WHERE structureId = ? AND owner = ?',
//       [structureId, req.session.user.id]
//     );

//     if (rows.length === 0) {
//       return res.status(403).json({ error: 'Not authorized for this structure' });
//     }

//     next();
//   } catch (err) {
//     console.error('Authorization check failed:', err);
//     res.status(500).json({ error: 'Authorization check failed' });
//   }
// } 

// Replace these with your application's real authentication/authorization middleware.
app.post(
  '/api/uploadAndUpdate',
  requireLogin,
  //requireStructureAccess,
  upload.single('photo'),
  async (req, res) => {
    const { structureId } = req.body;

    // Validate IDs according to their actual format/type.
    if (!/^\d+$/.test(String(structureId || ''))) {
      return res.status(400).json({ error: 'Invalid structureId' });
    }

    const fieldMap = {
      structureNameId: 'structureNameId',
      plotid: 'plotid',
      owner: 'owner',
      cid: 'cid',
      dkaccount: 'dkaccount',
      contact: 'contact',
      structureTypeId: 'structureTypeId',
      structureDescription: 'structureDescription',
      enumerator: 'enumerator',
      AoI: 'AoI'
    };

    const setClauses = [];
    const params = [];

    for (const [requestField, dbField] of Object.entries(fieldMap)) {
      if (req.body[requestField] !== undefined) {
        setClauses.push(`\`${dbField}\` = ?`);
        params.push(req.body[requestField]);
      }
    }

    let photoUrl = null;

    if (req.file) {
      // Use only validated identifiers in the final name; do not use plotid as a path.
      const plotid = String(req.body.plotid || '');
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(plotid)) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: 'Invalid plotid' });
      }

      const filename = `${plotid}-${structureId}${path.extname(req.file.filename)}`;
      const finalPath = path.resolve(uploadDir, filename);

      // Defense in depth: ensure the resolved path remains inside uploadDir.
      if (!finalPath.startsWith(uploadDir + path.sep)) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: 'Invalid upload path' });
      }

      try {
        await fs.promises.rename(req.file.path, finalPath);
      } catch (err) {
        fs.unlink(req.file.path, () => {});
        console.error('Upload rename failed:', err);
        return res.status(500).json({ error: 'Could not save upload' });
      }

      photoUrl = `/uploads/${encodeURIComponent(filename)}`;
      setClauses.push('`photopath` = ?');
      params.push(photoUrl);
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    params.push(structureId);

    try {
      const [result] = await promisePool.execute(
        `UPDATE structure SET ${setClauses.join(', ')} WHERE structureId = ?`,
        params
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Record not found' });
      }

      return res.json({ message: 'Update successful', photopath: photoUrl });
    } catch (err) {
      console.error('DB error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
  }
);

//Api Claimant Compensation by AoI excluding Kanjur Lab
app.get('/api/claimants1', (req, res) => {
  const aoIParam = req.query.aoi; // Get AoI value from query parameter

  // Validate aoIParam if necessary
  if (!aoIParam) {
    return res.status(400).json({ error: 'AoI parameter is required' });
  }
  const sqlQuery = `
SELECT
  Claimants.cid,
  Claimants.plotid,
  Claimants.claimant,
  Claimants.dk,
  Claimants.AoI,
  IFNULL(FruitsCosts.total_fruits_cost, 0) AS total_fruits_cost,
  IFNULL(FodderCosts.total_fodder_cost, 0) AS total_fodder_cost,
  IFNULL(TreesCosts.total_trees_cost, 0) AS total_trees_cost,
  IFNULL(StructureCosts.total_structure_cost, 0) AS total_structure_cost
FROM (
  SELECT
    cid,
    plotid,
    claimant,
    dk,
    AoI,
    fruitType
  FROM (
      SELECT tcid AS cid, plotid, claimant, fodderTdkacc AS dk, AoI AS AoI, NULL AS fruitType FROM fodder
      UNION
      SELECT fruitTenantCID AS cid, plotid, claimant, fruitTenantDkacct AS dk, AoI AS AoI, fruitType FROM fruits WHERE fruitType != 33
      UNION
      SELECT treeTenantcid AS cid, plotid, claimant, treeTenantDkAcc AS dk, AoI AS AoI, NULL AS fruitType FROM trees
      UNION
      SELECT od.cid, od.plotid, od.name AS claimant, NULL AS dk, AoI AS AoI, NULL AS fruitType FROM structureowner od
      UNION
      SELECT sd.dkaccount AS cid, sd.plotid, NULL AS claimant, sd.dkaccount AS dk, AoI AS AoI, NULL AS fruitType FROM structure sd
  ) AS RawClaimants
  GROUP BY cid, plotid, claimant, dk, AoI, fruitType
) AS Claimants
LEFT JOIN (
  SELECT fruitTenantCID AS cid, plotid, SUM(Amount) AS total_fruits_cost
  FROM fruits
  WHERE fruitType != 33
  GROUP BY fruitTenantCID
) AS FruitsCosts ON Claimants.cid = FruitsCosts.cid 
LEFT JOIN (
  SELECT tcid AS cid, SUM(Amount) AS total_fodder_cost
  FROM fodder
  GROUP BY tcid
) AS FodderCosts ON Claimants.cid = FodderCosts.cid 
LEFT JOIN (
  SELECT treeTenantcid AS cid, SUM(GrandTotalAmount) AS total_trees_cost
  FROM trees
  GROUP BY treeTenantcid
) AS TreesCosts ON Claimants.cid = TreesCosts.cid 
LEFT JOIN (
  SELECT sd.cid, sd.plotid, SUM(COALESCE(specq.costadjusted, 0) + COALESCE(boqadj.finalvaluestructure, 0)) AS total_structure_cost
  FROM structureowner od
  LEFT JOIN structure sd ON od.plotid = sd.plotid
  LEFT JOIN structurename sn ON sd.structureNameId = sn.id
  LEFT JOIN structuretype st ON sd.structureTypeId = st.id
  LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
  LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
  GROUP BY sd.cid, sd.plotid   -- Fixed here: removed extra comma
) AS StructureCosts ON Claimants.cid = StructureCosts.cid 
WHERE
  (IFNULL(FruitsCosts.total_fruits_cost, 0) +
   IFNULL(FodderCosts.total_fodder_cost, 0) +
   IFNULL(TreesCosts.total_trees_cost, 0) +
   IFNULL(StructureCosts.total_structure_cost, 0)) > 0
  AND Claimants.AoI = ?
  AND (Claimants.fruitType IS NULL OR Claimants.fruitType != 33)
GROUP BY
  Claimants.cid;`;

  // Run the query with aoI parameter
  pool.query(sqlQuery, [aoIParam], (error, results) => {
    if (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    } else {
      res.json(results);
    }
  });
});

//FruitsNew Kanjur Lib report
app.get('/api/claimants2', (req, res) => {
  const aoIParam = req.query.aoi; // Get AoI value from query parameter

  // Validate aoIParam if necessary
  if (!aoIParam) {
    return res.status(400).json({ error: 'AoI parameter is required' });
  }
  const sqlQuery = `
  SELECT
  Claimants.cid,
  Claimants.claimant,
  Claimants.plotid,
  Claimants.dk,
  Claimants.AoI,
  IFNULL(FruitsCosts.total_fruits_cost, 0) AS total_fruits_cost,
  IFNULL(FodderCosts.total_fodder_cost, 0) AS total_fodder_cost,
  IFNULL(TreesCosts.total_trees_cost, 0) AS total_trees_cost,
  IFNULL(StructureCosts.total_structure_cost, 0) AS total_structure_cost,
  Claimants.fname
FROM (
  SELECT
    cid,
    -- Corrected here
    plotid,
    claimant,
    dk,
    AoI,
    fname
  FROM (
    SELECT 
      CAST(tcid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
      CAST(plotId AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS plotid,
      CAST(claimant AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS claimant,
      CAST(fodderTdkacc AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS dk,
      CAST(AoI AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS AoI,
      NULL AS fname
    FROM fodder

    UNION ALL

    SELECT 
      CAST(fr.cid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
      CAST(fr.plotid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS plotid,
      CAST(fr.claimant AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS claimant,
      CAST(fr.dk AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS dk,
      CAST(fr.AoI AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS AoI,
      CAST(f.fname AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS fname
    FROM fruitsrate f
    LEFT JOIN (
      SELECT 
        CAST(cid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
        CAST(plotid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS plotid,
        CAST(claimant AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS claimant,
        CAST(dk AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS dk,
        CAST(AoI AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS AoI,
        CAST(fruitType AS SIGNED) AS fruitType
      FROM fruitsNew
      WHERE fruitType != 33
    ) fr ON fr.fruitType = f.id

    UNION ALL

    SELECT 
      CAST(treeTenantcid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
      CAST(plotid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS plotid,
      CAST(claimant AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS claimant,
      CAST(treeTenantDkAcc AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS dk,
      CAST(AoI AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS AoI,
      NULL AS fname
    FROM trees

    UNION ALL

    SELECT 
      CAST(od.cid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
      CAST(od.plotid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS plotid,
      CAST(od.name AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS claimant,
      NULL AS dk,
      CAST(AoI AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS AoI,
      NULL AS fname
    FROM structureowner od

    UNION ALL

    SELECT 
      CAST(sd.dkaccount AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
      CAST(sd.plotid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS plotid,
      NULL AS claimant,
      CAST(sd.dkaccount AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS dk,
      CAST(AoI AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS AoI,
      NULL AS fname
    FROM structure sd
  ) AS RawClaimants
  GROUP BY cid
) AS Claimants
LEFT JOIN (
  SELECT 
    CAST(cid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
    SUM(Amount) AS total_fruits_cost
  FROM fruitsNew
  WHERE fruitType != 33
  GROUP BY cid
) AS FruitsCosts ON Claimants.cid = FruitsCosts.cid

LEFT JOIN (
  SELECT 
    CAST(tcid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
    SUM(Amount) AS total_fodder_cost
  FROM fodder
  GROUP BY tcid
) AS FodderCosts ON Claimants.cid = FodderCosts.cid

LEFT JOIN (
  SELECT 
    CAST(treeTenantcid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
    SUM(GrandTotalAmount) AS total_trees_cost
  FROM trees
  GROUP BY treeTenantcid
) AS TreesCosts ON Claimants.cid = TreesCosts.cid

LEFT JOIN (
  SELECT
    CAST(sd.cid AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci) AS cid,
    SUM(COALESCE(specq.costadjusted, 0) + COALESCE(boqadj.finalvaluestructure, 0)) AS total_structure_cost
  FROM structureowner od
  LEFT JOIN structure sd ON od.plotid = sd.plotid
  LEFT JOIN structurename sn ON sd.structureNameId = sn.id
  LEFT JOIN structuretype st ON sd.structureTypeId = st.id
  LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
  LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
  GROUP BY sd.cid
) AS StructureCosts ON Claimants.cid = StructureCosts.cid

WHERE
  (IFNULL(FruitsCosts.total_fruits_cost, 0) +
   IFNULL(FodderCosts.total_fodder_cost, 0) +
   IFNULL(TreesCosts.total_trees_cost, 0) +
   IFNULL(StructureCosts.total_structure_cost, 0)) > 0
  AND Claimants.AoI = ?
  AND Claimants.cid IS NOT NULL
  AND Claimants.cid != ''
  AND (
    Claimants.fname IS NULL OR
    Claimants.fname != CAST('Dragon Fruit' AS CHAR CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci)
  );
`;

  // Run the query with aoI parameter
  pool.query(sqlQuery, [aoIParam], (error, results) => {
    if (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    } else {
      res.json(results);
    }
  });
});

//Claimant Fruits New
// Endpoint to fetch data from fruitsNew table
app.get('/api/fruitsNewdata', (req, res) => {
  const query = `
    SELECT fn.*, f.fname
    FROM fruitsNew fn
    LEFT JOIN fruitsrate f ON fn.fruitType COLLATE utf8mb4_unicode_ci = f.id COLLATE utf8mb4_unicode_ci;
  `;
  pool.query(query, (err, results) => {
    if (err) {
      console.error('Database query error:', err);
      res.status(500).json({ error: 'Database query error' });
    } else {
      res.json(results);
    }
  });
});


// // Enable CORS for all origins (or restrict as needed)
// const cors = require('cors');
// app.use(cors());
app.get('/api/methodbillofqty-details', (req, res) => {
  const structureIdParam = parseInt(req.query.structureId);
  if (isNaN(structureIdParam)) {
    return res.status(400).json({ error: 'Invalid or missing structureId parameter' });
  }

  const sqlQuery = 'SELECT * FROM methodbillofqty WHERE structureid = ?';

  connection.query(sqlQuery, [structureIdParam], (err, results) => {
    if (err) {
      console.error('Database query error:', err);
      return res.status(500).json({ error: 'Database query failed' });
    }
    res.json(results);
  });
});

//Fetch Fodder details// Endpoint to fetch data by CID
app.post('/fetch-fodder', (req, res) => {
  const { cid } = req.body;
  console.log('Received CID:', cid); // logs the CID for debugging
  // Validate input
  if (!cid || typeof cid !== 'string') {
    return res.json({ status: 'error', message: 'Invalid CID' });
  }

  // Query to fetch data based on CID
  const sql = 'SELECT * FROM fodder WHERE tcid = ?';

  connection.query(sql, [cid], (err, results) => {
    if (err) {
      console.error('Query error:', err);
      return res.json({ status: 'error', message: 'Database query error' });
    }

    // For illustration: assuming 'claimant' and 'tcid' columns exist
    // You might need to adjust based on your actual table schema
    const claimant = results.length > 0 ? results[0].claimant : '';

    res.json({
      status: 'success',
      data: {
        claimant: claimant,
        tcid: cid,
        plots: results
      }
    });
  });
});
//Update Fodder
app.post('/update-fodder', (req, res) => {
  const { tcid, claimant, fodderTcontact, fodderTDkacc, tag } = req.body;

  // Validate required fields
  if (!tcid) {
    return res.json({ status: 'error', message: 'CID is required' });
  }

  // Build update object
  const updateData = {
    claimant: claimant,
    fodderTcontact: fodderTcontact,
    fodderTDkacc: fodderTDkacc,
    // Include 'tag' if needed
    // tag: tag
  };

  // Remove undefined or null or empty string values
  Object.keys(updateData).forEach(key => {
    if (updateData[key] === undefined || updateData[key] === null || updateData[key] === '') {
      delete updateData[key];
    }
  });

  // Ensure there's data to update
  if (Object.keys(updateData).length === 0) {
    return res.json({ status: 'error', message: 'No data provided to update' });
  }

  // Update query: match by CID
  const sql = 'UPDATE fodder SET ? WHERE tcid = ?';

  connection.query(sql, [updateData, tcid], (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.json({ status: 'error', message: 'Database update error' });
    }

    if (result.affectedRows > 0) {
      res.json({ status: 'success', message: 'Record updated successfully' });
    } else {
      res.json({ status: 'error', message: 'No record found with the given CID' });
    }
  });
});


// //Fetch Fruits details// Endpoint to fetch data by CID
// app.post('/fetch-fruit', (req, res) => {
//   const { cid } = req.body;
//   console.log('Received CID:', cid); // logs the CID for debugging
//   // Validate input
//   if (!cid || typeof cid !== 'string') {
//     return res.json({ status: 'error', message: 'Invalid CID' });
//   }

//   // Query to fetch data based on CID
//   const sql = 'SELECT * FROM fruits WHERE fruitTenantCID = ?';

//   connection.query(sql, [cid], (err, results) => {
//     if (err) {
//       console.error('Query error:', err);
//       return res.json({ status: 'error', message: 'Database query error' });
//     }

//     // For illustration: assuming 'claimant' and 'tcid' columns exist
//     // You might need to adjust based on your actual table schema
//     const claimant = results.length > 0 ? results[0].claimant : '';

//     res.json({
//       status: 'success',
//       data: {
//         claimant: claimant,
//         fruitTenantCID: cid,
//         plots: results
//       }
//     });
//   });
// });
// Fetch Fruits details
// Endpoint to fetch data by CID
app.post('/fetch-fruit', (req, res) => {
  const { cid } = req.body;
  console.log('Received CID:', cid); // logs the CID for debugging
  // Validate input
  if (!cid || typeof cid !== 'string') {
    return res.json({ status: 'error', message: 'Invalid CID' });
  }

  // Query to fetch data based on CID
  const sql = `
    SELECT 
      plotid,
      claimant,
      fruitTenantCID,
      fruitTenantcontact,
      fruitTenantDkAcct,
      fruitbearingcount,
      fruitYear,
      fruitType
    FROM fruits
    WHERE fruitTenantCID = ?`;

  connection.query(sql, [cid], (err, results) => {
    if (err) {
      console.error('Query error:', err);
      return res.json({ status: 'error', message: 'Database query error' });
    }

    // Send data with all relevant fields
    res.json({
      status: 'success',
      data: {
        claimant: results.length > 0 ? results[0].claimant : '',
        fruitTenantCID: cid,
        plots: results
      }
    });
  });
});
//Update Fruits
// app.post('/update-fruit', (req, res) => {
//   const { fruitTenantCID, claimant, fruitTenantcontact, fruitTenantDkacct,tag } = req.body;

//   // Validate required fields
//   if (!tcid) {
//     return res.json({ status: 'error', message: 'CID is required' });
//   }

//   // Build update object
//   const updateData = {
//     claimant: claimant,
//     fruitTenantcontact: fruitTenantcontact,
//     fruitTenantDkacct: fruitTenantDkacct,
//     //fruitbearingcount:fruitbearingcount
//     // Include 'tag' if needed
//     // tag: tag
//   };

//   // Remove undefined or null or empty string values
//   Object.keys(updateData).forEach(key => {
//     if (updateData[key] === undefined || updateData[key] === null || updateData[key] === '') {
//       delete updateData[key];
//     }
//   });

//   // Ensure there's data to update
//   if (Object.keys(updateData).length === 0) {
//     return res.json({ status: 'error', message: 'No data provided to update' });
//   }

//   // Update query: match by CID
//   const sql = 'UPDATE fruits SET ? WHERE fruitTenantCID = ?';

//   connection.query(sql, [updateData, fruitTenantCID], (err, result) => {
//     if (err) {
//       console.error('Update error:', err);
//       return res.json({ status: 'error', message: 'Database update error' });
//     }

//     if (result.affectedRows > 0) {
//       res.json({ status: 'success', message: 'Record updated successfully' });
//     } else {
//       res.json({ status: 'error', message: 'No record found with the given CID' });
//     }
//   });
// });
app.post('/update-fruit', (req, res) => {
  const {
    fruitTenantCID,
    claimant,
    fruitTenantcontact,
    fruitTenantDkAcct,
    fruitYear,
    fruitbearingcount
  } = req.body;

  // Check for CID
  if (!fruitTenantCID) {
    return res.json({ status: 'error', message: 'CID is required' });
  }

  const updateData = {};

  if (claimant !== undefined) updateData.claimant = claimant;
  if (fruitTenantcontact !== undefined) updateData.fruitTenantcontact = fruitTenantcontact;
  if (fruitTenantDkAcct !== undefined) updateData.fruitTenantDkAcct = fruitTenantDkAcct;
  if (fruitYear !== undefined) updateData.fruitYear = fruitYear;
  if (fruitbearingcount !== undefined) {
    const count = Number(fruitbearingcount);
    if (!isNaN(count)) {
      updateData.fruitbearingcount = count;
    }
  }

  // Remove empty strings or undefined
  Object.keys(updateData).forEach(key => {
    if (updateData[key] === undefined || updateData[key] === null || updateData[key] === '') {
      delete updateData[key];
    }
  });

  if (Object.keys(updateData).length === 0) {
    return res.json({ status: 'error', message: 'No data provided to update' });
  }

  const sql = 'UPDATE fruits SET ? WHERE fruitTenantCID = ?';

  connection.query(sql, [updateData, fruitTenantCID], (err, result) => {
    if (err) {
      console.error('Update error:', err);
      return res.json({ status: 'error', message: 'Database update error' });
    }

    if (result.affectedRows > 0) {
      res.json({ status: 'success', message: 'Record updated successfully' });
    } else {
      res.json({ status: 'error', message: 'No record found with the given CID' });
    }
  });
});

//Api for fruits fecth and update for fruits new
app.post('/fetch-fruitsnew', (req, res) => {
  const { cid } = req.body;
  if (!cid) {
    return res.json({ status: 'error', message: 'CID is required' });
  }
  const sql = 'SELECT * FROM fruitsNew WHERE cid = ?';
  connection.query(sql, [cid], (err, results) => {
    if (err) {
      console.error(err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    res.json({ records: results });
  });
});
//api update fruitsnew
app.post('/update-fruitsnew', (req, res) => {
  const { cid, claimant, contact, dk, yr0, yr1, yr2, yr3, yr4, yr5, amount } = req.body;

  const updateFields = {};
  if (cid !== undefined) updateFields.cid = cid;
  if (claimant !== undefined) updateFields.claimant = claimant;
  if (contact !== undefined) updateFields.contact = contact;
  if (dk !== undefined) updateFields.dk = dk;
  if (yr0 !== undefined) updateFields.yr0 = yr0;
  if (yr1 !== undefined) updateFields.yr1 = yr1;
  if (yr2 !== undefined) updateFields.yr2 = yr2;
  if (yr3 !== undefined) updateFields.yr3 = yr3;
  if (yr4 !== undefined) updateFields.yr4 = yr4;
  if (yr5 !== undefined) updateFields.yr5 = yr5;
  if (amount !== undefined) {
    const amt = parseFloat(amount);
    if (!isNaN(amt)) updateFields.Amount = amt;
  }

  const sql = 'UPDATE fruitsNew SET ? WHERE cid = ?';

  connection.query(sql, [updateFields, cid], (err, result) => {
    if (err) {
      console.error(err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    if (result.affectedRows > 0) {
      res.json({ status: 'success' });
    } else {
      res.json({ status: 'error', message: 'No record found with that Plot ID' });
    }
  });
});

// Fetch trees by CID
app.post('/fetch-trees', (req, res) => {
  const { cid } = req.body;
  if (!cid) {
    return res.json({ status: 'error', message: 'CID is required' });
  }
  const sql = 'SELECT * FROM trees WHERE treeTenantcid = ?';
  connection.query(sql, [cid], (err, results) => {
    if (err) {
      console.error(err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    res.json({ records: results });
  });
});

// Update trees by CID
app.post('/update-trees', (req, res) => {
  const { cid, claimant, treeTenantContact, treeTenantDkAcc } = req.body;

  // Validate CID presence
  if (!cid) {
    return res.json({ status: 'error', message: 'CID is required for update' });
  }

  // Optional: validate CID pattern if needed
  const cidPattern = /^[a-zA-Z0-9\-]+$/; // adjust pattern as needed
  if (!cidPattern.test(cid)) {
    return res.json({ status: 'error', message: 'CID does not match expected pattern' });
  }

  // Prepare update fields, exclude cid from updateFields if not changing the primary key
  const updateFields = {};
  if (claimant !== undefined) updateFields.claimant = claimant;
  if (treeTenantContact !== undefined) updateFields.treeTenantContact = treeTenantContact;
  if (treeTenantDkAcc !== undefined) updateFields.treeTenantDkAcc = treeTenantDkAcc;

  const sql = 'UPDATE trees SET ? WHERE treeTenantcid = ?';

  // Pass cid as the identifier
  connection.query(sql, [updateFields, cid], (err, result) => {
    if (err) {
      console.error('DB Error:', err);
      return res.json({ status: 'error', message: 'Database error' });
    }

    if (result.affectedRows > 0) {
      res.json({ status: 'success' });
    } else {
      res.json({ status: 'error', message: 'No records updated with that CID' });
    }
  });
});

// Fetch records by CID
app.get('/structure/:cid', (req, res) => {
  const { cid } = req.params;

  const sql = 'SELECT * FROM structure WHERE cid = ?';
  connection.query(sql, [cid], (err, results) => {
    if (err) {
      console.error('DB Error:', err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    if (results.length === 0) {
      return res.json({ status: 'error', message: 'No data found' });
    }
    // Return the first matching record
    res.json({ status: 'success', data: results[0] });
  });
});


// Update record by CID
app.post('/update-structure', (req, res) => {
  const { cid, owner, contact, dkaccount } = req.body;

  if (!cid) {
    return res.json({ status: 'error', message: 'CID is required for update' });
  }

  const updateFields = {};
   if (cid !== undefined) updateFields.cid = cid;
  if (owner !== undefined) updateFields.owner = owner;
  if (contact !== undefined) updateFields.contact = contact;
  if (dkaccount !== undefined) updateFields.dkaccount = dkaccount;
  

  const sql = 'UPDATE structure SET ? WHERE cid = ?';

  connection.query(sql, [updateFields, cid], (err, result) => {
    if (err) {
      console.error('DB Error:', err);
      return res.json({ status: 'error', message: 'Database error' });
    }
    if (result.affectedRows > 0) {
      res.json({ status: 'success' });
    } else {
      res.json({ status: 'error', message: 'No records updated with that CID' });
    }
  });
});

// Endpoint API for GMC Land Transaction
app.post('/submit-gmclandtrans', async (req, res) => {
  console.log('Received data:', req.body);
  try {
    const query = `
      INSERT INTO GMCLandTransaction (
        Date, TransType, Transferor, TrorCid, TrorDz, TrorGewog, TrorVil, TrorContact,
        Transferee, TreeCid, TreeDz, TreeGewog, TreeVil, TreeContact,TDz,TGewog, Thram, PlotId,
        LandType, NetArea, TransArea, Cost, Reasons
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?,?)
    `;

    const params = [
      req.body.Date,
      req.body.TransType,
      req.body.Transferor,
      req.body.TrorCid,
      req.body.TrorDz,
      req.body.TrorGewog,
      req.body.TrorVil,
      req.body.TrorContact,
      req.body.Transferee,
      req.body.TreeCid,
      req.body.TreeDz,
      req.body.TreeGewog,
      req.body.TreeVil,
      req.body.TreeContact,
      req.body.TDz,
      req.body.TGewog,
      req.body.Thram,
      req.body.PlotId,
      req.body.LandType,
      req.body.NetArea,
      req.body.TransArea,
      req.body.Cost,
      req.body.Reasons
    ];

    // Use promisePool for async/await
    const [result] = await promisePool.query(query, params);
    console.log('Insert result:', result);

    res.json({ message: 'Data inserted successfully' });
  } catch (err) {
    console.error('Error during insert:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Fetch gewogs based on dzid
app.get('/get-gewogs', (req, res) => {
  const dzid = parseInt(req.query.dzid, 10);
  if (isNaN(dzid)) {
    return res.json([]);
  }

  const query = 'SELECT * FROM gewog WHERE dzid = ?';
  connection.query(query, [dzid], (err, results) => {
    if (err) {
      console.error('Error fetching gewogs:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(results);
  });
});


// Endpoint to fetch user data by username
app.get('/api/user', (req, res) => {
  const username = req.query.username;

  if (!username) {
    return res.status(400).json({ error: 'Username is required' });
  }

  const query = 'SELECT * FROM users WHERE user = ?'; // update table/column name
  connection.query(query, [username], (err, results) => {
   if (err) {
      console.error('Database query error:', err);
      return res.status(500).json({ error: 'Database query error', details: err.message });
    }
    if (results.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userData = results[0];
    delete userData.password; // exclude password
    res.json(userData);
  });
});

// POST endpoint to fetch from GMCLandTransaction table
app.post('/fetch-gmcland', (req, res) => {
  const { cid } = req.body;
  console.log("cid",cid)
  if (!cid) {
    return res.status(400).json({ error: 'CID is required' });
  }

  // Query to select records with matching CID
  const sql = 'SELECT * FROM GMCLandTransaction WHERE TrorCid = ?';

  connection.query(sql, [cid], (error, results) => {
    if (error) {
      console.error('Error executing query:', error);
      return res.status(500).json({ error: 'Database query error' });
    }
    res.json(results);
  });
});


// Handle verification data saving
app.post('/save-verification', (req, res) => {
  const {
    cid,
    census_registration,
    land_holding,
    source_of_income,
    shop_income_statement,
    other_statement,
    recommendations,
    verifiedby
  } = req.body;

  if (!cid) {
    return res.json({ success: false, error: 'CID is required' });
  }

  // Map verifiedby to verified_by
  const verified_by = verifiedby;

  const sql = `
    INSERT INTO LandVerification (
      cid, census_registration, land_holding, source_of_income,
      shop_income_statement, other_statement, recommendations, verified_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  connection.query(
    sql,
    [cid, census_registration, land_holding, source_of_income,
     shop_income_statement, other_statement, recommendations, verified_by],
    (error, results) => {
      if (error) {
        console.error('Error inserting verification:', error);
        return res.status(500).json({ success: false, error: error.message });
      }
      res.json({ success: true });
    }
  );
});

// Route to fetch data by CID
app.post('/fetch-verification', (req, res) => {
  const { cid } = req.body;
  console.log('Received CID:', cid);
  if (!cid) {
    return res.status(400).json({ error: 'CID is required' });
  }

  // Query to select from LandVerification where cid matches
  const sql = 'SELECT * FROM LandVerification WHERE cid = ?';

  connection.query(sql, [cid], (err, results) => {
    if (err) {
      console.error('Database query error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(results);  // results is an array of matching records
  });
});

// Endpoint to handle land verification update
// Endpoint to handle land verification update
app.post('/update-land-verification', (req, res) => {
  const { cid, update_land_team, land_team_by, signature } = req.body;

  if (!cid || !update_land_team || !land_team_by || !signature) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }

  const sql = `
    UPDATE LandVerification
    SET landteam = ?, landteamsig = ?, landteamby = ?
    WHERE cid = ?
  `;

  connection.query(sql, [update_land_team, signature, land_team_by, cid], (err, results) => {
    if (err) {
      console.error('Error updating record:', err);
      return res.status(500).json({ message: 'Database error.', error: err.message });
    }

    if (results.affectedRows === 0) {
      return res.status(404).json({ message: 'Record not found for given CID.' });
    }

    res.json({ message: 'Record updated successfully.' });
  });
});

//end point for update final verification
app.post('/update-land-verification-final', (req, res) => {
  console.log('Received update request:', req.body);
  const { cid, update_approve, approve_by, signature } = req.body;

  if (!cid || !update_approve || !approve_by || !signature) {
    console.log('Missing fields:', { cid, update_approve, approve_by, signature });
    return res.status(400).json({ message: 'Missing required fields.' });
  }

  const sql = `
    UPDATE LandVerification
    SET approve = ?, actionby = ?, actionsig = ?
    WHERE cid = ?
  `;

  connection.query(sql, [update_approve, approve_by, signature, cid], (err, results) => {
    if (err) {
      console.error('Error updating record:', err);
      return res.status(500).json({ message: 'Database error.', error: err.message });
    }

    if (results.affectedRows === 0) {
      console.log('No record found for CID:', cid);
      return res.status(404).json({ message: 'Record not found for given CID.' });
    }

    console.log('Record updated successfully for CID:', cid);
    res.json({ message: 'Record updated successfully.' });
  });
});

//Api GMCLandTransaction
// app.get('/api/gmclandtransactions', (req, res) => {
//   connection.query('SELECT * FROM GMCLandTransaction', (error, results) => {
//     if (error) {
//       res.status(500).send('Database query error');
//     } else {
//       res.json(results);
//     }
//   });
// });
app.get('/api/gmclandtransactions', (req, res) => {
  const query = `
   SELECT *
   FROM GMCLandTransaction t
  `;
  connection.query(query, (error, results) => {
    if (error) {
      res.status(500).send('Database query error');
    } else {
      res.json(results);
    }
  });
});

// Fetch data from LandVerification table
app.get('/api/landverification', (req, res) => {
  pool.query('SELECT * FROM LandVerification', (err, results) => {
    if (err) {
      console.error('Error fetching data:', err);
      res.status(500).json({ error: 'Database error' });
    } else {
      res.json(results);
    }
  });
});

// Handle GMC Tree issue form submission
// Handle GMC Tree issue form submission
app.post('/submit-gmc-tree', (req, res) => {
  console.log('Received /submit-gmc-tree POST request');
   console.log('Request body:', req.body); // debug
  let {
    species,
    common_name,
    height,
    issued_to,
    cid,
    contact_phone,
   // geolocation_link
  } = req.body;

  // Replace undefined with null
  species = species !== undefined ? species : null;
  common_name = common_name !== undefined ? common_name : null;
  height = height !== undefined ? height : null;
  issued_to = issued_to !== undefined ? issued_to : null;
  cid = cid !== undefined ? cid : null;
  contact_phone = contact_phone !== undefined ? contact_phone : null;

  const insertQuery = `
    INSERT INTO GMC_issued_trees 
    (species, common_name, height, issued_to, cid, contact_phone)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  connection.execute(
    insertQuery,
    [species, common_name, height, issued_to, cid, contact_phone],
    (err, results) => {
      if (err) {
        console.error('Error inserting data:', err);
        res.status(500).json({
          message: 'Error saving data.',
          error: err.toString(),
          stack: err.stack,
          details: err
        });
      } else {
        res.send('Tree issued successfully!');
      }
    }
  );
});
// fetch by CID GMC trees
app.get('/gmctrees-cid', (req, res) => {
  const cid = req.query.cid;
  if (!cid) {
    return res.status(400).json({ error: 'CID is required' });
  }
  const query = 'SELECT * FROM GMC_issued_trees WHERE cid = ? LIMIT 1';
  connection.execute(query, [cid], (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.length > 0) {
      res.json(results[0]);
    } else {
      res.json(null);
    }
  });
});

// fetch by ID GMC trees
app.get('/gmctrees-id', (req, res) => {
  const id = req.query.id;
  if (!id) {
    return res.status(400).json({ error: 'ID is required' });
  }
  const query = 'SELECT * FROM GMC_trees_planted WHERE id = ? LIMIT 1';
  connection.execute(query, [id], (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.length > 0) {
      res.json(results[0]);
    } else {
      res.json(null);
    }
  });
});

// Define getConnection function
function getConnection(callback) {
  pool.getConnection(callback);
}


//fetch tree photo by Tree ID
// app.get('/getTreePhotos', async (req, res) => {
//   const id = req.query.tree_id;
//   console.log('Received request for tree_id:', id); // Log received ID
//   if (!id) {
//     return res.status(400).json({ error: 'ID is required' });
//   }

//   try {
//     const connection = await getConnection();
//     const [results] = await connection.execute(
//       'SELECT * FROM tree_photos WHERE tree_id= ? ORDER BY uploaded_at DESC',
//       [id]
//     );
//     console.log('Query results:', results); // Log query results
//     res.json(results);
//   } catch (err) {
//     // Log the full error object for detailed info
//     console.error('Database error:', err);
    
//     // Send detailed error message in response (for debugging only, remove in production)
//     res.status(500).json({ 
//       error: 'Internal server error', 
//       message: err.message,
//       stack: err.stack,
//       code: err.code,
//       errno: err.errno
//     });
//   }
// });
// app.get('/getTreePhotos', (req, res) => {
//   const id = req.query.tree_id;
//   if (!id) {
//     return res.status(400).json({ error: 'ID is required' });
//   }

//   getConnection((err, connection) => {
//     if (err) {
//       console.error('Error getting connection:', err);
//       return res.status(500).json({ error: 'Database connection error' });
//     }

//     connection.execute(
//       'SELECT * FROM tree_photos WHERE tree_id= ? ORDER BY uploaded_at DESC',
//       [id],
//       (err, results) => {
//         connection.release(); // release connection back to pool
//         if (err) {
//           console.error('Query error:', err);
//           return res.status(500).json({ error: 'Query execution error' });
//         }
//         res.json(results);
//       }
//     );
//   });
// });
app.get('/getTreePhotos', (req, res) => {
  const id = req.query.tree_id;
  if (!id) {
    return res.status(400).json({ error: 'ID is required' });
  }

  getConnection((err, connection) => {
    if (err) {
      console.error('Error getting connection:', err);
      return res.status(500).json({ 
        error: 'Database connection error', 
        details: err.message, // Include error message
        stack: err.stack    // Include stack trace
      });
    }

    const query = `
      SELECT 
        t.id AS Tree_ID,
        t.species,
        t.common_name,
        t.height,
        t.plantedby,
        t.plantationdate,
        t.location,
        t.geolocation_link,
        p.photo_url AS photo_url,
        p.uploaded_at
      FROM 
        GMC_trees_planted t
      JOIN 
        tree_photos p ON t.id = p.tree_id
      WHERE 
        p.tree_id = ?;
    `;

    connection.execute(
      query,
      [id],
      (err, results) => {
        connection.release(); // release connection back to pool
        if (err) {
          console.error('Query error:', err);
          return res.status(500).json({ 
            error: 'Query execution error', 
            details: err.message, // Include detailed error
            stack: err.stack
          });
        }
        res.json(results);
      }
    );
  });
});


  // API route to fetch data tree record all
app.get('/api/get-tree-records', (req, res) => {
  connection.query(`
    SELECT 
      *
    FROM GMC_trees_planted
  `, (err, rows) => {
    if (err) {
      console.error('Database query error:', err);
      return res.status(500).json({ error: 'Failed to fetch data' });
    }
    res.json(rows);
  });
});

//update geolocation by CID
app.post('/update-geolocation', (req, res) => {
  const { cid, geolocation_link } = req.body;

  // Validate inputs
  if (!cid || !geolocation_link) {
    return res.json({ success: false, message: 'Missing parameters' });
  }

  // SQL query to update the geolocation_link for the specific CID
  const query = 'UPDATE GMC_issued_trees SET geolocation_link = ? WHERE cid = ?';

  connection.query(query, [geolocation_link, cid], (err, results) => {
    if (err) {
      console.error('Error updating geolocation:', err);
      return res.json({ success: false, message: 'Database error' });
    }

    // Check if any rows were affected
    if (results.affectedRows === 0) {
      return res.json({ success: false, message: 'CID not found' });
    }

    res.json({ success: true });
  });
});

// Endpoint to fetch tree record by treeid
app.get('/get-tree/:id', (req, res) => {
  const treeId = req.params.id;

  const query = 'SELECT * FROM GMC_trees_planted WHERE id = ?';
  connection.query(query, [treeId], (err, results) => {
    if (err) {
      console.error('Error querying database:', err);
      return res.status(500).json({ message: 'Database error' });
    }
    if (results.length > 0) {
      // Send the first matched record
      res.json({ tree: results[0] });
    } else {
      res.status(404).json({ message: 'Tree record not found' });
    }
  });
});

// Endpoint to delete tree record by treeid
// Endpoint to delete a tree record by treeid
app.delete('/delete-tree/:id', (req, res) => {
  const treeId = req.params.id;

  const deleteQuery = 'DELETE FROM GMC_trees_planted WHERE id = ?';

  connection.query(deleteQuery, [treeId], (err, results) => {
    if (err) {
      console.error('Error deleting record:', err);
      return res.status(500).json({ message: 'Database error' });
    }
    if (results.affectedRows > 0) {
      res.json({ message: 'Tree record deleted successfully' });
    } else {
      res.status(404).json({ message: 'Tree record not found' });
    }
  });
});


// //submission tree plantation
app.post('/submit-gmc-treeplantation', (req, res) => {
  console.log('Received /submit-gmc-treeplantation POST request');
   console.log('Request body:', req.body); // debug
  let {
    species,
    common_name,
    height,
    plantedby,
    pother,
    location,
    planteddate,
    geolocation_link
   // geolocation_link
  } = req.body;

  // Replace undefined with null
  species = species !== undefined ? species : null;
  common_name = common_name !== undefined ? common_name : null;
  height = height !== undefined ? height : null;
  plantedby = plantedby !== undefined ? plantedby : null;
  pother = pother !== undefined ? pother : null;
  location = location !== undefined ? location : null;
  planteddate = planteddate !== undefined ? planteddate : null;
  geolocation_link = geolocation_link !== undefined ? geolocation_link : null

  const insertQuery = `
    INSERT INTO GMC_trees_planted 
    (species, common_name, height, plantedby, pother, plantationdate, location, geolocation_link)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  connection.execute(
    insertQuery,
    [species, common_name, height, plantedby, pother, planteddate, location, geolocation_link],
    (err, results) => {
      if (err) {
        console.error('Error inserting data:', err);
        res.status(500).json({
          message: 'Error saving data.',
          error: err.toString(),
          stack: err.stack,
          details: err
        });
      } else {
        res.send('Captured successfully!');
      }
    }
  );
});

// Update existing tree record
app.put('/update-gmc-tree/:treeid', (req, res) => {
  const treeId = req.params.treeid;
  console.log('Received update for tree ID:', treeId);
  console.log('Request body:', req.body);

  let {
    species,
    common_name,
    height,
    plantedby,
    pother,
    location,
    planteddate,
    geolocation_link
  } = req.body;

  // Convert empty strings to null
  species = species !== undefined && species !== '' ? species : null;
  common_name = common_name !== undefined && common_name !== '' ? common_name : null;
  height = height !== undefined && height !== '' ? height : null;
  plantedby = plantedby !== undefined && plantedby !== '' ? plantedby : null;
  pother = pother !== undefined && pother !== '' ? pother : null;
  location = location !== undefined && location !== '' ? location : null;
  planteddate = planteddate !== undefined && planteddate !== '' ? planteddate : null;
  geolocation_link = geolocation_link !== undefined && geolocation_link !== '' ? geolocation_link : null;

  const updateQuery = `
    UPDATE GMC_trees_planted
    SET species = ?, common_name = ?, height = ?, plantedby = ?, pother = ?, plantationdate = ?, location = ?, geolocation_link = ?
    WHERE id = ?
  `;

  connection.execute(
    updateQuery,
    [species, common_name, height, plantedby, pother, planteddate, location, geolocation_link, treeId],
    (err, results) => {
      if (err) {
        console.error('Error updating data:', err);
        res.status(500).json({
          message: 'Error updating data.',
          error: err.toString(),
          stack: err.stack,
          details: err
        });
      } else {
        res.send('Update successful!');
      }
    }
  );
});

// multer setup for multiple file uploads
// multer setup for multiple file uploads with static directory
const storageptree = multer.diskStorage({
  destination: function (req, file, cb) {
    // Use a static directory for initial upload
    const uploadPath = path.join('uploads', 'tree_photos', 'temp');
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}_${timestamp}${ext}`);
  }
});
const uploadptree = multer({ storage: storageptree });

// Handle multiple file uploads
app.post('/submit-treephotos', uploadptree.array('uploadphoto', 10), async (req, res) => {
  console.log("Full req.body:", req.body);
  console.log("Uploaded files:", req.files);

  const { idf } = req.body;
  console.log('treeid:', idf);

  if (!idf) {
    return res.status(400).json({ status: 'error', message: 'Tree ID is required' });
  }

  if (!req.files || req.files.length === 0) {
    console.error("No files uploaded");
    return res.status(400).json({ status: 'error', message: 'No files uploaded.' });
  }

  const uploadedUrls = [];

  try {
    for (const file of req.files) {
      const oldPath = file.path;
      const ext = path.extname(file.originalname);
      const filename = `${file.fieldname}_${Date.now()}${ext}`;
      
      const finalDir = path.join('uploads', 'tree_photos', idf);
      fs.mkdirSync(finalDir, { recursive: true });
      
      const newPath = path.join(finalDir, filename);

      fs.renameSync(oldPath, newPath);

      uploadedUrls.push(newPath);

      const query = `INSERT INTO tree_photos (tree_id, photo_url, uploaded_at) VALUES (?, ?, ?)`;
      await connection.promise().query(query, [idf, newPath, new Date()]);
    }

    res.status(200).json({ status: 'success', uploadedUrls });
  } catch (err) {
    console.error("Error processing files:", err);
    res.status(500).json({ status: 'error', message: 'Server error', error: err.message });
  }
});

// Endpoint to get max tree ID
app.get('/get-max-tree-id', (req, res) => {
  const sql = 'SELECT MAX(id) AS maxId FROM GMC_trees_planted';

  pool.query(sql, (error, results) => {
    if (error) {
      console.error('Error fetching max ID:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    const maxId = results[0].maxId || 0; // default to 0 if table is empty
    res.json({ maxId });
  });
});

//API for finding AGE of the doma threes
// Function to parse range strings
function parseRange(rangeStr) {
  if (!rangeStr || rangeStr.trim() === "") return null;

  // Handle "12-19" or "1.0-1.8"
  const hyphenMatch = rangeStr.match(/([\d.]+)\s*-\s*([\d.]+)/);
  if (hyphenMatch) {
    const min = parseFloat(hyphenMatch[1]);
    const max = parseFloat(hyphenMatch[2]);
    if (!isNaN(min) && !isNaN(max)) {
      return { min, max };
    }
  }

  // Handle "1 to 2" or "1 to 2"
  const toMatch = rangeStr.match(/([\d.]+)\s*to\s*([\d.]+)/i);
  if (toMatch) {
    const min = parseFloat(toMatch[1]);
    const max = parseFloat(toMatch[2]);
    if (!isNaN(min) && !isNaN(max)) {
      return { min, max };
    }
  }

  // Handle "more than" ranges like "7 and more" or "30 and more"
  const moreMatch = rangeStr.match(/([\d.]+)\s*and\s*more|more\s*than\s*([\d.]+)/i);
  if (moreMatch) {
    const min = parseFloat(moreMatch[1] || moreMatch[2]);
    return { min, max: Infinity };
  }

  // Handle single number
  const val = parseFloat(rangeStr);
  if (!isNaN(val)) {
    return { min: val, max: val };
  }

  return null;
}

// Table data
const treeData = [
  {
    age: "0 years",
    description: "Those that have been transplanted three times from the nursery bed and planted in the field. The tree has not developed internode.",
    height: "0.6 to 1"
  },
  {
    age: "1 year",
    description: "The trees have entered an early growth stage, characterized by the development of internodes, emergence of new leaves, gradual increase in trunk girth, and darkening of stem coloration.",
    height: "1 to 2"
  },
  {
    age: "2 years",
    description: "The tree has developed 3-5 green internodes, the leaves have developed into canopy like shape, the trunk has increased plant height, leaf production and canopy extension.",
    height: "2-3.5"
  },
  {
    age: "3 years",
    description: "Slender, green to light-green trunks and the stem has not yet matured.",
    height: "3.5 to 5.5"
  },
  {
    age: "4 years",
    description: "Strong and prominent trunk development and expansion of canopy. The tree has not yet initiated flowering.",
    height: "5.5 to 7"
  },
  {
    age: "5 years",
    description: "Fruiting trees: Characterized by flowering and fruit production.",
    height: "7 and more"
  }
];

// Endpoint to analyze height
app.post('/analyze', (req, res) => {
  const heightInput = parseFloat(req.body.height);

  if (isNaN(heightInput)) {
    res.json({ message: 'Invalid height input' });
    return;
  }

  let result = {
    age: "Unable to determine",
    description: ""
  };

  for (const item of treeData) {
    const range = parseRange(item.height);
    if (range && heightInput >= range.min && heightInput <= range.max) {
      result.age = item.age;
      result.description = item.description;
      break;
    }
  }

  res.json(result);
});


//**********************************************************************************/
// Serve mapV.html directly visualization
app.get('/map', (req, res) => {
    res.sendFile(path.join(__dirname, 'mapV.html'));
});


app.get('/config', (req, res) => {
    res.json({ BASE_URL });
});

// Export the BASE_URL variable
module.exports.BASE_URL = BASE_URL;
// ********************************************
// Start the server
app.listen(PORT, () => console.log(`✅ Server running at ${BASE_URL}:${PORT}`));
// ********************************************

//*******END********
