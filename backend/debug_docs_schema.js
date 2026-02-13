const { createClient } = require("@supabase/supabase-js");

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || "https://rrdpjhiumjglvievvxgv.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyZHBqaGl1bWpnbHZpZXZ2eGd2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTc1NDI3NywiZXhwIjoyMDc3MzMwMjc3fQ.rFKeg-depP2bf723Yv2KR4IszJJQuR8vwB-dZh3lR_c";

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkSchema() {
    console.log("Fetching one row from application_documents...");
    
    // Select all columns
    const { data, error } = await supabase
        .from("application_documents")
        .select("*")
        .limit(1);

    if (error) {
        console.error("Error details:", error);
    } else if (data && data.length > 0) {
        console.log("Row Data Keys:", Object.keys(data[0]));
        console.log("Row Data:", data[0]);
    } else {
        console.log("No documents found in application_documents. Creating a dummy one to check schema...");
        // Insert a dummy doc to check schema if empty
        const { data: inserted, error: insertError } = await supabase
            .from("application_documents")
            .insert({
                file_name: "test.pdf",
                original_name: "test.pdf", 
                mime_type: "application/pdf",
                file_size: 1024,
                file_path: "test/path",
                document_type: "other",
                // application_id needs to be valid, but maybe we can skip if we just want error about column?
                // Actually, let's just list columns from error if insert fails due to missing column
            })
            .select();
            
         if (insertError) {
             console.log("Insert Error (might reveal schema):", insertError);
         } else {
             console.log("Inserted Row Keys:", Object.keys(inserted[0]));
         }
    }
}

checkSchema();
