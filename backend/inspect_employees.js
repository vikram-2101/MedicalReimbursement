const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL || "https://rrdpjhiumjglvievvxgv.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyZHBqaGl1bWpnbHZpZXZ2eGd2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTc1NDI3NywiZXhwIjoyMDc3MzMwMjc3fQ.rFKeg-depP2bf723Yv2KR4IszJJQuR8vwB-dZh3lR_c";

const supabase = createClient(supabaseUrl, supabaseKey);

async function inspectEmployees() {
    console.log("Fetching one row from employees...");
    const { data, error } = await supabase.from("employees").select("*").limit(1);

    if (error) {
        console.error("Error:", error);
    } else if (data && data.length > 0) {
        console.log("Employees Keys:", Object.keys(data[0]));
        console.log("Sample Data:", data[0]);
    } else {
        console.log("Employees table is empty, cannot infer schema.");
        // Try to insert a dummy to see error about missing columns? No, let's just create a dummy if empty.
    }
}

inspectEmployees();
