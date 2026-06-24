/**
 * Superadmin Promotion Utility
 * Usage:
 *   node promote-user.js <email_or_username>
 */

const path = require('path');
const fs = require('fs');

// Load environment variables from backend/.env
const dotenv = require('dotenv');
const envPath = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
} else {
    dotenv.config();
}

const db = require('./backend/database');
const { encrypt } = require('./backend/utils/crypto');

const target = process.argv[2];

if (!target) {
    console.log('\n❌ Error: Please specify an email or username.');
    console.log('Usage: node promote-user.js <email_or_username>');
    console.log('Example: node promote-user.js admin@example.com\n');
    process.exit(1);
}

const isEmail = target.includes('@');

db.serialize(() => {
    if (isEmail) {
        const encryptedEmail = encrypt(target);
        console.log(`Searching for user with email: ${target}...`);
        
        db.get(
            'SELECT id, username, email, role FROM users WHERE email = ? OR email = ?',
            [encryptedEmail, target],
            (err, user) => {
                if (err) {
                    console.error('❌ Database error:', err);
                    process.exit(1);
                }

                if (user) {
                    // User exists, promote them
                    db.run(
                        "UPDATE users SET role = 'superadmin' WHERE id = ?",
                        [user.id],
                        function(updateErr) {
                            if (updateErr) {
                                console.error('❌ Failed to update role:', updateErr);
                            } else {
                                console.log(`\n==========================================`);
                                console.log(`✅ SUCCESS: User '${user.username}' promoted!`);
                                console.log(`   Email: ${target}`);
                                console.log(`   New Role: superadmin`);
                                console.log(`==========================================\n`);
                            }
                            process.exit(0);
                        }
                    );
                } else {
                    // User doesn't exist, add to whitelist
                    console.log(`User with email '${target}' not found in database.`);
                    console.log(`Adding '${target}' to system whitelist as superadmin...`);
                    
                    db.run(
                        'INSERT INTO system_whitelists (email, role) VALUES (?, ?) ON CONFLICT(email) DO UPDATE SET role = ?',
                        [target.toLowerCase(), 'superadmin', 'superadmin'],
                        function(whitelistErr) {
                            if (whitelistErr) {
                                console.error('❌ Failed to update whitelist:', whitelistErr);
                            } else {
                                console.log(`\n==========================================`);
                                console.log(`✅ SUCCESS: Email whitelisted!`);
                                console.log(`   Email: ${target}`);
                                console.log(`   Whitelisted Role: superadmin`);
                                console.log(`   Note: When you register/login with this email,`);
                                console.log(`         you will automatically get full access.`);
                                console.log(`==========================================\n`);
                            }
                            process.exit(0);
                        }
                    );
                }
            }
        );
    } else {
        // Search by username
        console.log(`Searching for user with username: ${target}...`);
        
        db.get(
            'SELECT id, username, email, role FROM users WHERE username = ?',
            [target],
            (err, user) => {
                if (err) {
                    console.error('❌ Database error:', err);
                    process.exit(1);
                }

                if (user) {
                    db.run(
                        "UPDATE users SET role = 'superadmin' WHERE id = ?",
                        [user.id],
                        function(updateErr) {
                            if (updateErr) {
                                console.error('❌ Failed to update role:', updateErr);
                            } else {
                                console.log(`\n==========================================`);
                                console.log(`✅ SUCCESS: User '${user.username}' promoted!`);
                                console.log(`   New Role: superadmin`);
                                console.log(`==========================================\n`);
                            }
                            process.exit(0);
                        }
                    );
                } else {
                    console.log(`\n❌ User with username '${target}' not found.`);
                    console.log('Please register the user first, or specify an email to whitelist.\n');
                    process.exit(1);
                }
            }
        );
    }
});
