// Import required modules
const express = require('express'); // Web framework for routing
const createCsvWriter = require('csv-writer').createObjectCsvWriter; // CSV file writer library
const PDFDocument = require('pdfkit'); // PDF document generation library
const fs = require('fs'); // Node.js file system module
const path = require('path'); // Node.js path module
const Vehicle = require('../models/Vehicle'); // Vehicle model for database operations
const db = require('../database'); // Database connection
const { authenticateToken, authorizeAdmin, authorizeRole } = require('../middleware/auth'); // Authentication middleware
const { decrypt } = require('../utils/crypto'); // Decryption utility for emails

// Create Express router instance
const router = express.Router();

// Apply authentication middleware to all export routes
router.use(authenticateToken);

// GET /api/exports/logs/csv - Export parking logs (entry/exit) as CSV
router.get('/logs/csv', authorizeAdmin, (req, res) => {
  const { startDate, endDate, period } = req.query;

  // Base query to fetch parking sessions with user and vehicle details
  let query = `
        SELECT 
            ps.entry_time, 
            ps.exit_time, 
            v.vehicle_number, 
            v.vehicle_type, 
            v.owner_name as v_owner,
            u.username as u_username, 
            u.email,
            sec_in.username as security_entry,
            sec_out.username as security_exit
        FROM parking_sessions ps
        LEFT JOIN vehicles v ON ps.vehicle_id = v.id
        LEFT JOIN users u ON v.email = u.email
        LEFT JOIN users sec_in ON ps.scanned_by_entry = sec_in.id
        LEFT JOIN users sec_out ON ps.scanned_by_exit = sec_out.id
    `;

  let params = [];
  let conditions = [];

  // Filter by date based on period or custom range
  if (period === 'daily') {
    conditions.push("date(ps.entry_time) = date('now', 'localtime')");
  } else if (period === 'monthly') {
    conditions.push("strftime('%Y-%m', ps.entry_time) = strftime('%Y-%m', 'now', 'localtime')");
  } else if (period === 'yearly') {
    conditions.push("strftime('%Y', ps.entry_time) = strftime('%Y', 'now', 'localtime')");
  } else if (startDate && endDate) {
    conditions.push("date(ps.entry_time) BETWEEN ? AND ?");
    params.push(startDate, endDate);
  }

  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ");
  }

  query += " ORDER BY ps.entry_time DESC";

  db.all(query, params, async (err, rows) => {
    if (err) {
      console.error("Error fetching logs:", err);
      return res.status(500).json({ error: "Failed to fetch logs" });
    }

    const tempFilePath = path.join(__dirname, `temp_logs_${Date.now()}.csv`);

    try {
      const csvWriter = createCsvWriter({
        path: tempFilePath,
        header: [
          { id: 'entry_time', title: 'Entry Time' },
          { id: 'exit_time', title: 'Exit Time' },
          { id: 'vehicle_number', title: 'Vehicle Number' },
          { id: 'vehicle_type', title: 'Vehicle Type' },
          { id: 'owner_name', title: 'Owner Name' },
          { id: 'email', title: 'Email' },
          { id: 'security_entry', title: 'Scanned By (Entry)' },
          { id: 'security_exit', title: 'Scanned By (Exit)' }
        ]
      });

      // Process rows to handle decryption and null values
      const processedRows = rows.map(row => ({
        entry_time: row.entry_time,
        exit_time: row.exit_time || 'Active Session',
        vehicle_number: row.vehicle_number || 'N/A',
        vehicle_type: row.vehicle_type || 'N/A',
        owner_name: row.u_username || row.v_owner || 'N/A',
        email: row.email ? decrypt(row.email) : 'N/A', // Decrypt email
        security_entry: row.security_entry || 'System/Auto',
        security_exit: row.security_exit || 'System/Auto'
      }));

      await csvWriter.writeRecords(processedRows);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="parking_logs_${period || 'custom'}.csv"`);

      const fileStream = fs.createReadStream(tempFilePath);
      fileStream.pipe(res);

      fileStream.on('end', () => {
        fs.unlink(tempFilePath, (err) => {
          if (err) console.error("Error deleting temp file:", err);
        });
      });

      fileStream.on('error', (streamErr) => {
        console.error("Stream error:", streamErr);
        res.end();
      });

    } catch (csvError) {
      console.error("CSV Generation Error:", csvError);
      res.status(500).json({ error: "Failed to generate CSV" });
    }
  });
});

// GET /api/exports/wrong-parking/csv - Export wrong parking details as CSV (admin, security, superadmin)
router.get('/wrong-parking/csv', authorizeRole(['admin', 'security', 'superadmin']), (req, res) => {
  const { startDate, endDate, period } = req.query;

  let query = `
    SELECT 
      vl.id,
      vl.vehicle_number,
      vl.owner_name,
      vl.phone_number,
      vl.issue_type,
      vl.location,
      vl.ticket_status,
      vl.created_at,
      u.username as reported_by
    FROM violation_logs vl
    LEFT JOIN users u ON vl.security_user_id = u.id
  `;

  let params = [];
  let conditions = [];

  if (period === 'daily') {
    conditions.push("date(vl.created_at) = date('now', 'localtime')");
  } else if (period === 'monthly') {
    conditions.push("strftime('%Y-%m', vl.created_at) = strftime('%Y-%m', 'now', 'localtime')");
  } else if (period === 'yearly') {
    conditions.push("strftime('%Y', vl.created_at) = strftime('%Y', 'now', 'localtime')");
  } else if (startDate && endDate) {
    conditions.push("date(vl.created_at) BETWEEN ? AND ?");
    params.push(startDate, endDate);
  }

  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ");
  }
  query += " ORDER BY vl.created_at DESC";

  db.all(query, params, async (err, rows) => {
    if (err) return res.status(500).json({ error: "Failed to fetch wrong parking logs" });

    const tempFilePath = path.join(__dirname, `temp_wp_${Date.now()}.csv`);
    try {
      const csvWriter = createCsvWriter({
        path: tempFilePath,
        header: [
          { id: 'created_at', title: 'Reported At' },
          { id: 'vehicle_number', title: 'Vehicle Number' },
          { id: 'owner_name', title: 'Owner Name' },
          { id: 'phone_number', title: 'Phone Number' },
          { id: 'issue_type', title: 'Issue Type' },
          { id: 'location', title: 'Location' },
          { id: 'ticket_status', title: 'Status' },
          { id: 'reported_by', title: 'Reported By' }
        ]
      });

      const processedRows = rows.map(row => ({
        created_at: row.created_at,
        vehicle_number: row.vehicle_number || 'N/A',
        owner_name: row.owner_name || 'N/A',
        phone_number: row.phone_number ? row.phone_number : 'N/A',
        issue_type: row.issue_type || 'N/A',
        location: row.location || 'N/A',
        ticket_status: row.ticket_status || 'N/A',
        reported_by: row.reported_by || 'System'
      }));

      await csvWriter.writeRecords(processedRows);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="wrong_parking_${period || 'custom'}.csv"`);
      
      const fileStream = fs.createReadStream(tempFilePath);
      fileStream.pipe(res);
      fileStream.on('end', () => fs.unlink(tempFilePath, () => {}));
    } catch (csvError) {
      console.error("CSV Generation Error:", csvError);
      res.status(500).json({ error: "Failed to generate CSV" });
    }
  });
});

// GET /api/exports/vehicles/csv - Export vehicle data as CSV file (admin only)
router.get('/vehicles/csv', authorizeAdmin, async (req, res) => {
  try {
    // Retrieve all vehicles from database for export (up to 1000 records)
    const vehicles = await Vehicle.findAll(1000, 0);

    if (vehicles.length === 0) {
      return res.status(404).json({ error: 'No vehicles found to export' });
    }

    // Configure CSV writer with column headers
    const csvWriter = createCsvWriter({
      path: 'temp_vehicles.csv', // Temporary file path
      header: [
        { id: 'vehicle_number', title: 'Vehicle Number' },
        { id: 'vehicle_type', title: 'Vehicle Type' },
        { id: 'owner_name', title: 'Owner Name' },
        { id: 'email', title: 'Email' },
        { id: 'phone_number', title: 'Phone Number' }
      ]
    });

    // Generate CSV file with vehicle data
    await csvWriter.writeRecords(vehicles);

    // Set HTTP headers for file download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="vehicles_export.csv"');

    // Stream the CSV file to the client
    const fileStream = fs.createReadStream('temp_vehicles.csv');
    fileStream.pipe(res);

    // Remove temporary file after streaming completes
    fileStream.on('end', () => {
      fs.unlinkSync('temp_vehicles.csv');
    });

  } catch (error) {
    console.error('CSV export error:', error);
    res.status(500).json({ error: 'Failed to export CSV' });
  }
});

// GET /api/exports/vehicles/pdf - Export vehicle data as PDF report (admin only)
router.get('/vehicles/pdf', authorizeAdmin, async (req, res) => {
  try {
    // Retrieve all vehicles from database for export
    const vehicles = await Vehicle.findAll(1000, 0);

    if (vehicles.length === 0) {
      return res.status(404).json({ error: 'No vehicles found to export' });
    }

    // Initialize PDF document with A4 size and margins
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const filename = 'vehicles_export.pdf';

    // Set HTTP headers for PDF file download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // Pipe PDF content directly to response stream
    doc.pipe(res);

    // Add report header
    doc.fontSize(20).text('VNR Parking Pilot - Vehicle Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'center' });
    doc.moveDown(2);

    // Define table layout parameters
    const tableTop = 150;
    const colWidths = [35, 50, 80, 70, 50, 80, 165];
    // Removed EV column, increased email width

    let currentY = tableTop;

    // Create table header with background
    doc.font('Helvetica-Bold');
    doc.rect(50, currentY - 5, 500, 25).fill('#f0f0f0').stroke();
    doc.fillColor('black').fontSize(10);

    // Draw column headers
    let xPos = 50;
    const headers = ['ID', 'Type', 'Number', 'Model', 'Color', 'Owner', 'Email'];
    headers.forEach((header, i) => {
      doc.text(header, xPos + 5, currentY + 5, { width: colWidths[i], align: 'left' });
      xPos += colWidths[i];
    });

    currentY += 25;

    // Generate table rows for each vehicle
    doc.font('Helvetica');
    vehicles.forEach((vehicle, index) => {
      // Alternate row background colors for readability
      if (index % 2 === 0) {
        doc.rect(50, currentY - 5, 500, 20).fill('#f9f9f9').stroke();
      }

      // Prepare row data
      xPos = 50;
      const rowData = [
        vehicle.id.toString(),
        vehicle.vehicle_type.toUpperCase(),
        vehicle.vehicle_number,
        vehicle.model || 'N/A',
        vehicle.color || 'N/A',
        vehicle.owner_name,
        vehicle.email
      ];

      // Draw each cell in the row
      rowData.forEach((data, i) => {
        doc.fillColor('black').text(data, xPos + 5, currentY + 2, { width: colWidths[i], align: 'left' });
        xPos += colWidths[i];
      });

      currentY += 20;

      // Add new page if content exceeds page height
      if (currentY > 700) {
        doc.addPage();
        currentY = 50;
      }
    });

    // Add summary statistics section
    doc.moveDown(2);
    doc.font('Helvetica-Bold').fontSize(12);
    doc.text(`Total Vehicles: ${vehicles.length}`, 50, currentY);
    doc.text(`EV Vehicles: ${vehicles.filter(v => v.is_ev).length}`, 200, currentY);
    doc.text(`Regular Vehicles: ${vehicles.filter(v => !v.is_ev).length}`, 350, currentY);

    // Add footer with generation info
    doc.fontSize(8).fillColor('gray');
    doc.text('Generated by VNR Parking Pilot System', 50, doc.page.height - 50, { align: 'center' });

    // Finalize and close the PDF document
    doc.end();

  } catch (error) {
    console.error('PDF export error:', error);
    res.status(500).json({ error: 'Failed to export PDF' });
  }
});

// GET /api/exports/stats - Retrieve export statistics (admin only)
router.get('/stats', authorizeAdmin, async (req, res) => {
  try {
    // Get vehicle statistics from database
    const stats = await Vehicle.getStats();

    // Return formatted statistics with timestamp
    res.json({
      totalVehicles: stats.total_vehicles,
      evVehicles: stats.total_ev,
      carVehicles: stats.total_cars,
      bikeVehicles: stats.total_bikes,
      exportDate: new Date().toISOString()
    });
  } catch (error) {
    console.error('Export stats error:', error);
    res.status(500).json({ error: 'Failed to get export statistics' });
  }
});




// Export the router for use in main application
module.exports = router;
