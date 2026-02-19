
import nodemailer from "nodemailer";
import { logger } from "./logger";

console.log("SMTP_USER:", process.env.SMTP_USER);
console.log("SMTP_PASS:", process.env.SMTP_PASS ? "Loaded" : "Missing");

// Email configuration
const smtpConfig = {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
};

// Create transporter
const transporter = nodemailer.createTransport(smtpConfig);

/**
 * Send an email
 * @param to Recipient email
 * @param subject Email subject
 * @param html Email content (HTML)
 */
export async function sendEmail(
    to: string,
    subject: string,
    html: string
): Promise<boolean> {
    try {
        // Skip sending emails in test environment or if credentials are missing
        if (
            process.env.NODE_ENV === "test" ||
            !process.env.SMTP_USER ||
            !process.env.SMTP_PASS
        ) {
            logger.info(`[MOCK EMAIL] To: ${to}, Subject: ${subject}`);
            return true;
        }

        const info = await transporter.sendMail({
            from: `"${process.env.FROM_NAME || "JNU Medical Centre"}" <${process.env.FROM_EMAIL || process.env.SMTP_USER
                }>`,
            to,
            subject,
            html,
        });

        logger.info(`Email sent: ${info.messageId}`);
        return true;
    } catch (error) {
        logger.error("Error sending email:", error);
        return false;
    }
}

/**
 * Send account created email to retired faculty
 * @param email Recipient email
 * @param name Recipient name
 * @param password Temporary password
 * @param loginUrl Login URL
 */
export async function sendAccountCreatedEmail(
    email: string,
    name: string,
    password: string,
    loginUrl: string,
    username?: string
): Promise<boolean> {
    const subject = "JNU Medical Reimbursement - Account Created";
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a56db;">Welcome to JNU Medical Reimbursement System</h2>
        <p>Dear ${name},</p>
        <p>Your retired faculty registration request has been approved.</p>
        <p>An account has been created for you with the following credentials:</p>
    <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Email:</strong> ${email}</p>
            ${username ? `<p><strong>Username:</strong> ${username}</p>` : ''}
            <p><strong>Temporary Password:</strong> ${password}</p>
        </div>
        <p>Please log in and change your password immediately.</p>
        <p>
            <a href="${loginUrl}" style="background-color: #1a56db; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Login Here</a>
        </p>
        <p>If the button doesn't work, copy and paste this link into your browser:</p>
        <p>${loginUrl}</p>
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;" />
        <p style="font-size: 12px; color: #6b7280;">This is an automated message. Please do not reply to this email.</p>
    </div>
    `;

    return sendEmail(email, subject, html);
}

/**
 * Send application status update email
 */
export async function sendApplicationStatusEmail(
    email: string,
    employeeName: string,
    applicationNumber: string,
    status: "approved" | "rejected" | "needs_clarification",
    remarks?: string
): Promise<boolean> {
    let subject = "";
    let color = "";
    let statusText = "";
    let message = "";

    switch (status) {
        case "approved":
            subject = `Application Approved - ${applicationNumber}`;
            color = "#16a34a"; // Green
            statusText = "Approved";
            message = "We are pleased to inform you that your medical reimbursement application has been approved and forwarded to the Administration Department for final processing and payment.";
            break;
        case "rejected":
            subject = `Application Rejected - ${applicationNumber}`;
            color = "#dc2626"; // Red
            statusText = "Rejected";
            message = "We regret to inform you that your medical reimbursement application has been rejected.";
            break;
        case "needs_clarification":
            subject = `Clarification Required - ${applicationNumber}`;
            color = "#ca8a04"; // Yellow/Gold
            statusText = "Needs Clarification";
            message = "Your application requires further clarification or additional documents before it can be processed.";
            break;
    }

    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: ${color};">${subject}</h2>
        <p>Dear ${employeeName},</p>
        <p>${message}</p>
        
        <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Application Number:</strong> ${applicationNumber}</p>
            <p><strong>Status:</strong> <span style="color: ${color}; font-weight: bold;">${statusText}</span></p>
            ${remarks ? `<p><strong>Remarks/Reason:</strong><br/>${remarks}</p>` : ''}
        </div>

        <p>Please log in to the portal to view full details${status === 'needs_clarification' ? ' and provide the requested information' : ''}.</p>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;" />
        <p style="font-size: 12px; color: #6b7280;">This is an automated message from JNU Medical Reimbursement System.</p>
    </div>
    `;

    return sendEmail(email, subject, html);
}
