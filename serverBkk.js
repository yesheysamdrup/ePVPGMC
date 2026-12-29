const express = require('express');
const mysql = require('mysql2');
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

const app = express();
const PORT = 3000;

// ********************************************
// Define your base URL (adjust as needed)
// Use the ngrok URL if you are using ngrok for external access
const BASE_URL = " https://403c-157-10-143-0.ngrok-free.app"; // Or your local URL like "http://localhost" if not using ngrok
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
const connection = mysql.createPool({ // Using a pool is generally better for performance
    host:'172.30.10.37',//'157.10.136.152',//'172.21.22.9', // '202.144.155.22',Database Host
    user: 'ysam', // Database User
    password: '1510', // Database Password
    database: 'gmcias', // Database Name
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test database connection on startup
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


// Middleware - Order matters!
// CORS middleware should be among the first to handle preflight requests
app.use(cors({
    origin: '*', // Allow all origins for development. For production, specify your frontend origin(s).
    methods: ['GET', 'POST', 'PUT', 'DELETE'], // Allowed HTTP methods
    allowedHeaders: ['Content-Type', 'Authorization'] // Allowed headers
}));

// Body parsing middleware
app.use(express.json()); // For parsing application/json
app.use(express.urlencoded({ extended: true })); // For parsing application/x-www-form-urlencoded
app.use(bodyParser.json()); // Redundant if using express.json() and express.urlencoded()

// Serve static frontend files from "public" folder
app.use(express.static(path.join(__dirname, 'public')));

// Serve static files from the uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ✅ Set up EJS (if you're using it, otherwise remove)
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Route for the main index page (if you have one in 'public')
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

//-----------------------------------------------
// Route to get the boundary wise plots and area
//-----------------------------------------------
// SELECT boundary, COUNT(*) AS plot_count, SUM(tos_area) AS total_area
        // FROM masterthrams
        //GROUP BY boundary;
app.get('/boundary-stats', async (req, res) => {
    const query = `SELECT COUNT(*) AS plot_count, SUM(Area) AS total_area
        FROM masterthramsrnb;`;
    try {
        const [results] = await connection.promise().query(query);
        res.json(results);
    } catch (err) {
        console.error("Database query error:", err);
        res.status(500).send(err);
    }
});
//Fetch Data
app.post('/fetch-data', (req, res) => {
    const { cid } = req.body;
    
    if (!cid) return res.status(400).json({ status: 'error', message: 'CID is required' });
    
    const query = 'SELECT * FROM masterthrams WHERE owner_cid = ?';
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
                    tos_area: row.tos_area,
                    plot_name_dzongkha: row.plot_name_dzongkha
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
    const { plotid, structurename, sdes, structuretype, photo, enu } = req.body;

    const sql = `UPDATE structure SET plotid=?, structureNameId=?, structureDescription=?, structureTypeId=?, photopath=?, enumerator=? WHERE structureId=?`;

    try {
        const [results] = await connection.promise().query(sql, [plotid, parseInt(structurename), sdes, parseInt(structuretype), photo, enu, parseInt(sid)]);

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

    console.log(`Received CID: ${cid}`);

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

    const { cid, name, plotID, contact, altpl, dzongkhagPreference, rssamepl, rentsup, transsup, nopeople, studentaff, agincome, liveincome, busincome, rentingyear, monthlyrent, team } = req.body;
    console.log("Parsed Values:", cid, name, plotID, contact, altpl, dzongkhagPreference, rssamepl, rentsup, transsup, nopeople, studentaff, agincome, liveincome, busincome, rentingyear, monthlyrent, team);

    const query = `INSERT INTO tenant (cid, name, contact, plotid, alternativeplace, alternativedz,
        settlementsamearea, rentalsupport,transsuppot, nopeopleliving, studentaffected, agricultureincome, livestockincome, businessincome, rentingyear, monthlyrent,groupNo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?, ?, ?, ?)`;

    const values = [cid, name, plotID, contact, altpl, dzongkhagPreference, rssamepl, rentsup, transsup, nopeople, studentaff, agincome, liveincome, busincome, rentingyear, monthlyrent, team];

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
        crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, CropTenantCID, contact, dkaccount FROM `1phasecrops` WHERE CID = ?',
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

//update crops

app.post('/update-crop-cid', (req, res) => {
    const { cid, CropsTenantCID, CropsTenantContact, CropsTenantDkacc } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    const sql = `
        UPDATE 1phasecrops
        SET CropTenantCID=?, contact=?, dkaccount=?
        WHERE cid=?
    `;

    connection.query(sql, [CropsTenantCID, CropsTenantContact, CropsTenantDkacc, cid], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }

        if (results.affectedRows === 0) {
            return res.status(404).json({ error: 'CID not found' });
        }

        res.json({ message: 'Record updated successfully' });
    });
});

//update fruits
app.post('/update-fruit-cid', (req, res) => {
    const { cid, FruitTenantCID, FruitTenantContact, FruitTenantDkacc } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    const sql = `
        UPDATE 1phasefruits
        SET FruitTenantCID=?, FruitTenantContact=?, fruitTenantDkacc=?
        WHERE cid=?
    `;

    connection.query(sql, [FruitTenantCID, FruitTenantContact, FruitTenantDkacc, cid], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }

        if (results.affectedRows === 0) {
            return res.status(404).json({ error: 'CID not found' });
        }

        res.json({ message: 'Record updated successfully' });
    });
});


//---------------------------------------------------------------
// Route to submit data for Fruits Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbfruits', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload

    const { plotID, fruitname, fruito, fcount, mf, age, fbearing, annualincome, ot, tcid, tcontact, tdkacc, rate, amt, team } = req.body;
    console.log("Parsed Values:", plotID, fruitname, fruito, fcount, mf, age, fbearing, annualincome, ot, tcid, tcontact, tdkacc, rate, amt, team);

    const query = `INSERT INTO fruits (plotid, fruitType, fruitOther,totcountFruit, initSupportFruits, fruitYear,
        fruitbearingCount, fruitIncome, friutOwnerTenant,fruitTenantCID,fruitTenantcontact,fruitTenantDkAcct, Rate, Amount, GroupNO
    ) VALUES (?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [plotID, fruitname, fruito, fcount, mf, age, fbearing, annualincome, ot, tcid, tcontact, tdkacc, rate, amt, team];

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
        livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType, livestockTenantCID, livestockcontact, livestockdkacc FROM `1phaselivestock` WHERE owner_cid = ?',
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
app.post('/update-livestock-cid', (req, res) => {
    let { cid, livestockTenantCID, livestockTenantContact, livestockTenantDkacc } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    // Convert empty strings to null
    livestockTenantCID = livestockTenantCID === '' ? null : livestockTenantCID;
    livestockTenantContact = livestockTenantContact === '' ? null : livestockTenantContact;
    livestockTenantDkacc = livestockTenantDkacc === '' ? null : livestockTenantDkacc;

    // console.log('Updating record:', {
    //     cid,
    //     livestockTenantCID,
    //     livestockTenantContact,
    //     livestockTenantDkacc
    // });

    const sql = `
        UPDATE 1phaselivestock
        SET livestockTenantCID=?, livestockcontact=?, livestockdkacc=?
        WHERE cid=?
    `;

    connection.query(sql, [livestockTenantCID, livestockTenantContact, livestockTenantDkacc, cid], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }

        console.log('Update results:', results);
        if (results.affectedRows === 0) {
            return res.status(404).json({ error: 'CID not found or no change' });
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
app.post('/get-scientific-name', async (req, res) => {
    const { commonNameId } = req.body;

    if (!commonNameId || !commonNameMapping[commonNameId]) {
        return res.status(400).json({ status: 'error', message: 'Valid common name ID is required' });
    }

    const commonName = commonNameMapping[commonNameId];
    const query = 'SELECT treeScientific FROM treetype WHERE treesLocalCommon = ?';

    try {
        const [results] = await connection.promise().query(query, [commonName]);

        if (results.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Scientific name not found' });
        }

        res.json({
            status: 'success',
            scientific_name: results[0].treeScientific
        });
    } catch (err) {
        console.error("Database query error:", err);
        return res.status(500).json({ status: 'error', message: 'Database query error' });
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
      polv1,
      polv2,
      polrate,
      polamt,
      gtotal,
      ot,
      tcid,
      tcontact,
      tdkacc,
      team
    } = req.body;
  
    // Handle multiple timber categories
    const timbercateStr = Array.isArray(timbercat) ? timbercat.join(',') : timbercat;
  
    console.log("Parsed Values:", {
      plotID, treet, treet1, timbercateStr, timber, dbh, vol, notrees,
      tottreev, tottreect, tottree40, trate, tamt, sapcount, saprate,
      sapamt, polcount, polv1, polv2, polrate, polamt, gtotal,ot,tcid,tcontact,tdkacc, team
    });
  
    const query = `
      INSERT INTO trees (
        plotid, treesLocalCommon, treeScientific, timbercate, timberClass,
        treedhb, treevolume, treeNo, treeTotalVolumeM, treeVolCft,
        tree40recovery, treerate, treeamt, saplingCount, saplingRate,
        saplingAmt, polesCount, polesVolm, polesVolcft, polesRate,
        polesAmt, GrandTotalAmount, treeOwnerTenant, treeTenantcid, treeTenantContact,treeTenantDkAcc,GroupNo
      ) VALUES (?,?,?,?,?, ?,?,?,?,?, ?,?,?,?,?, ?,?,?,?,?, ?,?,?,?,?,?,?)`;
  
    const values = [
      plotID, treet, treet1, timbercateStr, timber,
      dbh, vol, notrees, tottreev, tottreect,
      tottree40, trate, tamt, sapcount, saprate,
      sapamt, polcount, polv1, polv2, polrate,
      polamt, gtotal,ot,tcid,tcontact,tdkacc, team
    ];
  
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
        trees: 'SELECT CID, ownerName, tree_plotid,TreeSpeciesLocal,TreeTotalVolume_M3,SaplingCount,PolesCount,TreeCount,tree_cost,treeTenantcid, treetenantcontact, treetenantdkacc FROM `1phasetrees` WHERE CID = ?'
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
app.post('/update-tree-cid', (req, res) => {
    let { cid, treeTenantCID, treeTenantContact, treeTenantDkacc } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    // Convert empty strings to null
    treeTenantCID = treeTenantCID === '' ? null : treeTenantCID;
    treeTenantContact = treeTenantContact === '' ? null : treeTenantContact;
    treeTenantDkacc = treeTenantDkacc === '' ? null : treeTenantDkacc;

    // console.log('Updating record:', {
    //     cid,
    //     livestockTenantCID,
    //     livestockTenantContact,
    //     livestockTenantDkacc
    // });

    const sql = `
        UPDATE 1phasetrees
        SET treeTenantCID=?, treeTenantcontact=?, treeTenantdkacc=?
        WHERE cid=?
    `;

    connection.query(sql, [treeTenantCID, treeTenantContact, treeTenantDkacc, cid], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }

        console.log('Update results:', results);
        if (results.affectedRows === 0) {
            return res.status(404).json({ error: 'CID not found or no change' });
        }

        res.json({ message: 'Record updated successfully' });
    });
});



//---------------------------------------------------------------
// Route to submit data for Fodder Info parcelbased
//---------------------------------------------------------------
app.post('/submit-pbfodder', async (req, res) => {
    console.log("Received Data:", req.body); // Log the request payload
    const { plotID, foddert, farea, foddercount, ot, tcid,tcontact,tdkacc, rate, amt, team } = req.body;
    console.log("Parsed Values:", plotID, foddert, farea, foddercount, ot, tcid,tcontact,tdkacc, rate, amt, team);

    const query = `INSERT INTO fodder (plotid, fodderType, fodderArea, fodderCount, ownerortenant,tcid,fodderTcontact,fodderTdkacc,Rate, Amount,GroupNo)VALUES (?,?, ?, ?, ?, ?, ?, ?, ?,?,?)`;

    const values = [plotID, foddert, farea, foddercount, ot, tcid,tcontact,tdkacc, rate, amt, team];

    console.log("Executing Query with Values:", values); // Log values being inserted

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
        fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodderArea,fodder_cost,landType ,fodderTenantcid, fodderTenantcontact, fodderTenantdkacc FROM `1phasefodder` WHERE CID = ?',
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

//update tree
app.post('/update-fodder-cid', (req, res) => {
    let { cid, fodderTenantCID, fodderTenantContact, fodderTenantDkacc } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    // Convert empty strings to null
    fodderTenantCID = fodderTenantCID === '' ? null : fodderTenantCID;
    fodderTenantContact = fodderTenantContact === '' ? null : fodderTenantContact;
    fodderTenantDkacc = fodderTenantDkacc === '' ? null : fodderTenantDkacc;

     console.log('Updating record:', {
        cid,
        fodderTenantCID,
        fodderTenantContact,
        fodderTenantDkacc
    });

    const sql = `
        UPDATE 1phasefodder
        SET fodderTenantCID=?, fodderTenantcontact=?, fodderTenantdkacc=?
        WHERE cid=?
    `;

    connection.query(sql, [fodderTenantCID, fodderTenantContact, fodderTenantDkacc, cid], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }

        console.log('Update results:', results);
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
        structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost, structureownercid,structureownercontact, structuredkacc FROM `1phasestructure` WHERE CID = ?',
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

//update tree
app.post('/update-structure-cid', (req, res) => {
    let { cid, StructureTenantCID, StructureTenantContact, StructureTenantDkacc } = req.body;

    if (!cid) {
        return res.status(400).json({ error: 'CID is required' });
    }

    // Convert empty strings to null
    StructureTenantCID = StructureTenantCID === '' ? null : StructureTenantCID;
    StructureTenantContact = StructureTenantContact === '' ? null : StructureTenantContact;
    StructureTenantDkacc = StructureTenantDkacc === '' ? null : StructureTenantDkacc;

     console.log('Updating record:', {
        cid,
        StructureTenantCID,
        StructureTenantContact,
        StructureTenantDkacc
    });

    const sql = `
        UPDATE 1phasestructure
        SET StructureownerCID=?, Structureownercontact=?, Structuredkacc=?
        WHERE cid=?
    `;

    connection.query(sql, [StructureTenantCID, StructureTenantContact, StructureTenantDkacc, cid], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }

        console.log('Update results:', results);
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
    if (!req.file) {
        console.error("File upload failed.");
        return res.status(400).json({
            status: 'error',
            message: 'File upload failed. Please check the file and try again. Photo is required.'
        });
    }

    const { structurename, plotID,so,cid,contact, structuretype, structuredes, enumerator } = req.body;
    const uploadphotoPath = req.file.path; // Save the path of the uploaded file

    // Log received data before SQL query
    console.log("Received Data:", {
        structurename,
        plotID,
        so,
        cid,
        contact,
        structuretype,
        structuredes,
        enumerator,
        uploadphotoPath,
        structureID: req.body.sid // Log the correct structure ID
    });

    const query = `INSERT INTO structure (structureNameId, plotid,owner,cid,contact, structureTypeId, structureDescription, photopath, enumerator) VALUES (?, ?, ?, ?, ?, ?,?,?,?)`;
    const values = [structurename, plotID, so,cid,contact,structuretype, structuredes, uploadphotoPath, enumerator];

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
app.get('/fetch-compensationdetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType FROM `1phasecrops` WHERE CID = ?',
        fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType  FROM `1phasefodder` WHERE CID = ?',
        fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost,landType FROM `1phasefruits` WHERE owner_cid = ?',
        livestock: 'Select owner_cid,ownerName,livstock_plotid,livestockType,livestockCount,livestock_cost,landType FROM `1phaselivestock` WHERE owner_cid = ?',
        structures: 'SELECT CID, ownerName, plotid, struct_sub_type, structure_cost FROM `1phasestructure` WHERE CID = ?',
        trees: 'SELECT CID, ownerName, tree_plotid,TreeCount,tree_cost FROM `1phasetrees` WHERE CID = ?'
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

//***********************************************************/
//1 Phase fruits Modules
//***********************************************************/
// Endpoint to get fruits details for a specific CID
app.get('/fetch-fruitsdetails/:cid', async (req, res) => {
    const cid = req.params.cid;

    const queries = {
        //crops: 'SELECT owner_cid,ownerName,crop_plotid,cropType,cropArea,crop_cost,landType, benificiary FROM `1phasecrops` WHERE CID = ?',
        //fodder: 'SELECT owner_cid,ownerName,fodder_plotid,fodderType,fodderCount,fodder_cost,landType ,benificiary FROM `1phasefodder` WHERE CID = ?',
        fruits: 'SELECT owner_cid,ownerName,fruit_plotid,fruitType,countFruit,fruitYear,fruit_cost, friutOwnerTenant, fruitTenantCID, fruitTenantContact, fruitTenantDkacc FROM `1phasefruits` WHERE owner_cid = ?',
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
            `SELECT
    od.plotid,
    od.cid,
    od.name AS owner_name,
    od.contact,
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
INNER JOIN structure sd ON od.plotid = sd.plotid
INNER JOIN structurename sn ON sd.structureNameId = sn.id
INNER JOIN structuretype st ON sd.structureTypeId = st.id
LEFT JOIN specificationqcg specq ON sd.structureId = specq.structureId
LEFT JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId
WHERE specq.structureId IS NOT NULL OR boqadj.structureId IS NOT NULL;`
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
            -- Data from methodqcgarea (e.g., for areaNo, length, width, calculatedarea)
            mq.areaNo,
            mq.length,
            mq.\`no\`, -- Assuming 'no' is a column in methodqcgarea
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
            specq.structureCost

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
        INNER JOIN specificationqcg specq ON sd.structureId = specq.structureId -- Changed from LEFT JOIN to INNER JOIN
        WHERE od.cid = ?;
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

    // Your SQL query - Modified to include all specq fields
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
            -- Data from methodbillofqty (e.g., for areaNo, length, width, calculatedarea)
                        mb.height,
                        mb.itemCode,
                        mb.length,
                        mb.\`no\`,
                        mb.qty,
						mb.rate,
						mb.unit,
						mb.width,
						mb.total,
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
				LEFT JOIN methodbillofqty mb on sd.structureId=mb.structureId
        INNER JOIN boqadjustment boqadj ON sd.structureId = boqadj.structureId -- Changed from LEFT JOIN to INNER JOIN
        WHERE od.cid =?;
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
                // Latest details data
                itemCode: row.itemCode,    
                height: row.height,
                length: row.length,
                no: row.no, // Assuming 'no' is the column name
                width: row.width,
                unit:row.unit,
                qty: row.qty,
                rate: row.rate,
                total: row.total,

                // Specification data - added all fields
                costindex:row.costindex,
                deduction:row.deduction,
                electricalworks:row.electricalworks,
                reasondeduction:row.reasondeduction,
                totalcost:row.totalcost,
                finalvaluestructure:row.finalvaluestructure
            });
        });
        res.json(ownerData);
    } catch (err) {
        console.error('Error executing query:', err);
        return res.status(500).json({ error: 'Error fetching data' });
    }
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