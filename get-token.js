import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const { getAuthToken } = require('@heyputer/puter.js/src/init.cjs');

console.log("====================================================");
console.log("Puter.js CLI Authentication Helper");
console.log("====================================================");
console.log("Opening your browser to log in to Puter...");
console.log("Please authenticate in the browser window that opens.");
console.log("====================================================");

try {
    const token = await getAuthToken();
    if (!token) {
        console.error("❌ Failed to retrieve authentication token.");
        process.exit(1);
    }
    
    console.log("✅ Successfully retrieved token!");
    
    // Read existing .env or create new
    const envPath = path.resolve(process.cwd(), '.env');
    let envContent = '';
    if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf8');
    }
    
    // Check if PUTER_AUTH_TOKEN already exists in .env
    const tokenRegex = /^PUTER_AUTH_TOKEN=.*$/m;
    if (tokenRegex.test(envContent)) {
        envContent = envContent.replace(tokenRegex, `PUTER_AUTH_TOKEN=${token}`);
    } else {
        envContent += `\nPUTER_AUTH_TOKEN=${token}\n`;
    }
    
    fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');
    console.log("✅ Saved PUTER_AUTH_TOKEN to .env file!");
    console.log("====================================================");
    console.log("You can now start/restart your server with:");
    console.log("  npm start");
    console.log("====================================================");
    process.exit(0);
} catch (error) {
    console.error("❌ Error during authentication:", error);
    process.exit(1);
}
