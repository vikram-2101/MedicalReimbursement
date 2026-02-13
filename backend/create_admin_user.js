const { createClient } = require("@supabase/supabase-js");
const bcrypt = require("bcrypt");

// Initialize Supabase client
// Using values from .env
const supabaseUrl = process.env.SUPABASE_URL || "https://rrdpjhiumjglvievvxgv.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyZHBqaGl1bWpnbHZpZXZ2eGd2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTc1NDI3NywiZXhwIjoyMDc3MzMwMjc3fQ.rFKeg-depP2bf723Yv2KR4IszJJQuR8vwB-dZh3lR_c";

const supabase = createClient(supabaseUrl, supabaseKey);

const ADMIN_USER = {
    email: "retired.admin@jnu.ac.in",
    password: "admin123",
    name: "Retired Verification Admin",
    role: "admin", // Using 'admin' role as per other admin users
    employeeId: "RET-ADMIN-01",
    department: "Administration"
};

async function createAdminUser() {
    console.log(`Checking if user ${ADMIN_USER.email} exists...`);

    try {
        // Check if user already exists
        const { data: existingUsers, error: checkError } = await supabase
            .from("admin_users")
            .select("*")
            .eq("email", ADMIN_USER.email);

        if (checkError) {
            console.error("Error checking user:", checkError);
            return;
        }

        if (existingUsers && existingUsers.length > 0) {
            console.log("User already exists. Updating password...");
            
            // Update password
            const passwordHash = await bcrypt.hash(ADMIN_USER.password, 10);
            
            const { error: updateError } = await supabase
                .from("admin_users")
                .update({ 
                    password: passwordHash,
                    is_active: true,
                    role: ADMIN_USER.role
                })
                .eq("email", ADMIN_USER.email);

            if (updateError) {
                console.error("Error updating user:", updateError);
            } else {
                console.log("User updated successfully!");
                console.log(`Credentials:\nEmail: ${ADMIN_USER.email}\nPassword: ${ADMIN_USER.password}`);
            }
            return;
        }

        // Create new user
        console.log("Creating new admin user...");
        const passwordHash = await bcrypt.hash(ADMIN_USER.password, 10);

        const { data, error: insertError } = await supabase
            .from("admin_users")
            .insert({
                email: ADMIN_USER.email,
                password: passwordHash,
                name: ADMIN_USER.name,
                role: ADMIN_USER.role,
                employee_id: ADMIN_USER.employeeId,
                department: ADMIN_USER.department,
                is_active: true
            });

        if (insertError) {
            console.error("Error creating user:", insertError);
        } else {
            console.log("Admin user created successfully!");
            console.log(`Credentials:\nEmail: ${ADMIN_USER.email}\nPassword: ${ADMIN_USER.password}`);
        }

    } catch (error) {
        console.error("Unexpected error:", error);
    }
}

createAdminUser();
