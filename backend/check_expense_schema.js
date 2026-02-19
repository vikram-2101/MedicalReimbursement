const { createClient } = require("@supabase/supabase-js");

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || "https://rrdpjhiumjglvievvxgv.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyZHBqaGl1bWpnbHZpZXZ2eGd2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTc1NDI3NywiZXhwIjoyMDc3MzMwMjc3fQ.rFKeg-depP2bf723Yv2KR4IszJJQuR8vwB-dZh3lR_c";

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkSchema() {
    console.log("Fetching one row from expense_items...");
    
    // Select all columns
    const { data, error } = await supabase
        .from("expense_items")
        .select("*")
        .limit(1);

    if (error) {
        console.error("Error details:", error);
    } else if (data && data.length > 0) {
        console.log("Row Data Keys:", Object.keys(data[0]));
    } else {
        console.log("No expenses found in expense_items. Cannot determine keys from data, but connection works.");
        // Try to insert a dummy to see error or success if we want to be sure, or just rely on 'error' not being 'column does not exist'
    }
}

checkSchema();
