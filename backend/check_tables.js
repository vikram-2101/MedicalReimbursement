const { createClient } = require("@supabase/supabase-js");

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || "https://rrdpjhiumjglvievvxgv.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyZHBqaGl1bWpnbHZpZXZ2eGd2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTc1NDI3NywiZXhwIjoyMDc3MzMwMjc3fQ.rFKeg-depP2bf723Yv2KR4IszJJQuR8vwB-dZh3lR_c";

const supabase = createClient(supabaseUrl, supabaseKey);

async function listTables() {
    console.log("Listing tables...");
    
    // We can't easily list tables with supabase-js unless we use rpc or inspect known tables.
    // However, since we saw an image with "cghs_card_number", let's try to select from 'employees' and see if it exists.
    
    const tablesToCheck = ['employees', 'users', 'faculty', 'staff', 'profiles'];
    
    for (const table of tablesToCheck) {
        const { data, error } = await supabase.from(table).select('*').limit(1);
        if (error) {
            console.log(`Table '${table}': Error - ${error.message}`);
        } else {
            console.log(`Table '${table}': Exists! Found ${data.length} rows.`);
            if (data.length > 0) {
                 console.log("Sample keys:", Object.keys(data[0]));
            }
        }
    }
}

listTables();
