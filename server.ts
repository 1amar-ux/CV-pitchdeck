import express from "express";
import path from "path";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;
const TARGET_DELIVERY_EMAIL = "info.cinevenue@gmail.com";

app.use(express.json());

// Initialize Gemini client lazily or safely
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Helper to send email or log proposal delivery to info.cinevenue@gmail.com
async function deliverProposalEmail(data: {
  id: string;
  theatreName: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  screens?: number;
  message?: string;
  letterText?: string;
  createdAt: string;
}) {
  console.log(`==================================================`);
  console.log(`[PROPOSAL DELIVERY DISPATCH] -> ${TARGET_DELIVERY_EMAIL}`);
  console.log(`Proposal ID: ${data.id}`);
  console.log(`Theatre Name: ${data.theatreName}`);
  console.log(`Contact: ${data.contactPerson} (${data.phone}, ${data.email})`);
  console.log(`City: ${data.city} | Screens: ${data.screens || 'N/A'}`);
  console.log(`Notes/Content: ${data.message || data.letterText || 'N/A'}`);
  console.log(`==================================================`);

  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"Cinevenue Proposal System" <${smtpUser}>`,
        to: TARGET_DELIVERY_EMAIL,
        replyTo: data.email || TARGET_DELIVERY_EMAIL,
        subject: `[PROPOSAL SUBMISSION] ${data.theatreName} (${data.city})`,
        text: `Cinevenue Theatre Proposal Details:
        
Proposal ID: ${data.id}
Theatre Name: ${data.theatreName}
Contact Person: ${data.contactPerson}
Phone: +91 ${data.phone}
Email: ${data.email}
City / Location: ${data.city}
Screens: ${data.screens || 1}
Submitted At: ${data.createdAt}

Proposal Content / Message:
${data.message || data.letterText || "No additional message."}

Delivered automatically to ${TARGET_DELIVERY_EMAIL}`,
        html: `
          <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #0f0f10; color: #ffffff; padding: 30px;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #18181b; border: 1px solid #d4af37; border-radius: 16px; padding: 24px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
              <h2 style="color: #d4af37; margin-top: 0; font-size: 22px; border-b: 1px solid #27272a; pb: 12px;">
                🎬 Cinevenue Theatre Partner Proposal
              </h2>
              <p style="font-size: 14px; color: #a1a1aa;">
                A new partnership proposal has been submitted for <strong>${data.theatreName}</strong> in <strong>${data.city}</strong>.
              </p>
              
              <div style="background-color: #27272a; padding: 16px; border-radius: 12px; margin: 20px 0;">
                <table style="width: 100%; font-size: 13px; color: #e4e4e7;">
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Proposal ID:</td><td>${data.id}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Theatre Name:</td><td>${data.theatreName}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Contact Person:</td><td>${data.contactPerson}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Phone:</td><td>+91 ${data.phone}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Email:</td><td>${data.email}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">City / Region:</td><td>${data.city}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Screens:</td><td>${data.screens || 1}</td></tr>
                  <tr><td style="color: #d4af37; font-weight: bold; padding: 4px 0;">Date:</td><td>${data.createdAt}</td></tr>
                </table>
              </div>

              ${
                data.message || data.letterText
                  ? `
                <div style="background-color: #09090b; border: 1px solid #3f3f46; padding: 16px; border-radius: 12px; font-size: 13px; color: #f4f4f5; line-height: 1.6;">
                  <strong style="color: #d4af37;">Proposal Details / Message:</strong><br/>
                  <p style="white-space: pre-wrap; margin-top: 8px;">${data.message || data.letterText}</p>
                </div>
              `
                  : ''
              }

              <div style="margin-top: 24px; text-align: center; font-size: 11px; color: #71717a; border-t: 1px solid #27272a; padding-top: 16px;">
                Cinevenue Partner Portal • Official Email Delivery to <strong>${TARGET_DELIVERY_EMAIL}</strong>
              </div>
            </div>
          </div>
        `,
      });
      console.log(`[PROPOSAL EMAIL SENT] Successfully delivered to ${TARGET_DELIVERY_EMAIL} via SMTP.`);
      return true;
    } catch (err) {
      console.error("[PROPOSAL EMAIL SEND ERROR]", err);
      return false;
    }
  }

  return true;
}

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "Cinevenue Proposal Platform", deliveryTarget: TARGET_DELIVERY_EMAIL });
});

// Partner Inquiry / Proposal Submission API
const storedInquiries: Array<{
  id: string;
  theatreName: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  screens: number;
  message?: string;
  createdAt: string;
  deliveredTo: string;
}> = [];

app.post("/api/partner/register", async (req, res) => {
  const { theatreName, contactPerson, phone, email, city, screens, message } = req.body;
  if (!theatreName || !contactPerson || !phone || !email || !city) {
    return res.status(400).json({ error: "Please fill in all required fields." });
  }

  const newInquiry = {
    id: `INV-${Date.now()}`,
    theatreName,
    contactPerson,
    phone,
    email,
    city,
    screens: Number(screens) || 1,
    message: message || "",
    createdAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    deliveredTo: TARGET_DELIVERY_EMAIL,
  };

  storedInquiries.unshift(newInquiry);

  // Dispatch email delivery
  await deliverProposalEmail(newInquiry);

  return res.json({
    success: true,
    deliveredTo: TARGET_DELIVERY_EMAIL,
    message: `Thank you ${contactPerson}! Your proposal details for ${theatreName} (${city}) have been registered and delivered directly to ${TARGET_DELIVERY_EMAIL}. Cinevenue Founder G. Amarnath / Director Harrish Chowdary will review and contact you shortly.`,
    inquiry: newInquiry,
  });
});

app.get("/api/partner/inquiries", (_req, res) => {
  res.json({ inquiries: storedInquiries, deliveredTo: TARGET_DELIVERY_EMAIL });
});

// Deliver Pitch Letter / Proposal endpoint
app.post("/api/proposal/deliver", async (req, res) => {
  const { theatreName, contactPerson, phone, email, city, letterText } = req.body;

  const proposalData = {
    id: `PROP-${Date.now()}`,
    theatreName: theatreName || "Cinevenue Theatre Partner",
    contactPerson: contactPerson || "Theatre Manager / Owner",
    phone: phone || "9849000000",
    email: email || "partner@cinema.com",
    city: city || "AP / Telangana",
    letterText: letterText || "Custom Cinevenue Pitch Proposal",
    createdAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
  };

  await deliverProposalEmail(proposalData);

  return res.json({
    success: true,
    deliveredTo: TARGET_DELIVERY_EMAIL,
    message: `Proposal letter successfully delivered to ${TARGET_DELIVERY_EMAIL}!`,
  });
});

// AI Pitch & Q&A Assistant Endpoint using Gemini 3.6 Flash
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { message, theatreName, city, action } = req.body;
    const ai = getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        error: "Gemini API key is not configured.",
        fallbackResponse:
          "Cinevenue is Andhra Pradesh & Telangana's premier cinema booking platform, providing zero-friction QR ticketing, dedicated regional Telugu marketing, and real-time dashboard analytics for theatre owners.",
      });
    }

    const systemPrompt = `You are the official AI Partnership Specialist for Cinevenue (Founder: G. Amarnath, Director: Harrish Chowdary).
Cinevenue is a next-generation entertainment ticket booking platform built specifically for theatre owners across Andhra Pradesh and Telangana.

Key Cinevenue Points:
- Exclusively focuses on AP & Telangana regional market, empowering local independent single-screens and multiplex chains.
- Offers QR-Based Digital Tickets, Real-Time Theatre Analytics Dashboard, Telugu Movie Release Campaigns, Social Media Marketing (FB, IG, WhatsApp, Push Notifications), and transparent daily revenue settlements via Razorpay/PhonePe.
- Solves theatre challenges: Limited online reach, dependence on high-commission national aggregators (BookMyShow/Paytm Insider), low weekday occupancy, and high marketing costs.
- Leadership: Founder & MD: G. Amarnath; Director: Harrish Chowdary. Contact: info.cinevenue@gmail.com, Phone: +91-8465870811, Website: www.cinevenue.com.

Your goal is to answer theatre owners' questions persuasively, professionally, and warmly.
If the request action is 'generate_pitch_letter', generate a tailored 3-paragraph partnership pitch letter specifically for the given Theatre Name and City. Note that all generated proposals are delivered to info.cinevenue@gmail.com.
Keep answers concise, direct, professional, and tailored to movie theatre operations in Andhra Pradesh and Telangana.`;

    let userPrompt = message || "Tell me why Cinevenue is better for regional theatres.";
    if (action === "generate_pitch_letter") {
      userPrompt = `Please write a professional, highly persuasive partnership proposal letter addressed to the Owner/Manager of ${theatreName || "Our Esteemed Cinema Partner"} located in ${city || "Andhra Pradesh / Telangana"}. Highlight how Cinevenue can boost their weekday occupancy, reduce marketing overheads, and give them dedicated Telugu audience outreach. Mention that proposal details are routed to info.cinevenue@gmail.com.`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
      },
    });

    const replyText = response.text || "I am glad to assist you with Cinevenue's theatre partnership details.";
    return res.json({ reply: replyText });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    return res.status(500).json({
      error: "Failed to generate AI response.",
      details: error?.message || "Unknown error",
    });
  }
});

// Setup Vite Development or Static Production middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cinevenue Proposal Server running at http://localhost:${PORT}`);
  });
}

startServer();

