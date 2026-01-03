// SMS utility functions
// Note: For Twilio integration, you'll need a backend server.
// This file provides the structure and uses native SMS protocol as fallback.

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  fromNumber: string;
  apiUrl?: string; // Your backend API URL that handles Twilio
}

let twilioConfig: TwilioConfig | null = null;

export function setTwilioConfig(config: TwilioConfig): void {
  twilioConfig = config;
}

export async function sendSMSTwilio(
  to: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  if (!twilioConfig?.apiUrl) {
    return { success: false, error: 'Twilio not configured. Please set up backend API.' };
  }

  try {
    // Use environment variable if available, otherwise use configured URL
    const apiUrl = import.meta.env.VITE_TWILIO_API_URL || twilioConfig.apiUrl;
    const endpoint = apiUrl ? `${apiUrl}/send-sms` : '/api/send-sms';
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        message,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to send SMS via Twilio');
    }

    return { success: true };
  } catch (error) {
    console.error('Error sending SMS via Twilio:', error);
    return { success: false, error: (error as Error).message };
  }
}

export function sendSMSNative(phone: string, message: string): void {
  // Use native SMS protocol - works on mobile devices even without internet
  // (uses cellular network)
  const cleanedPhone = phone.replace(/\D/g, '');
  const encodedMessage = encodeURIComponent(message);
  const smsUrl = `sms:${cleanedPhone}?body=${encodedMessage}`;
  
  // Try to open native SMS app
  // Use a temporary anchor element to avoid navigation issues
  const link = document.createElement('a');
  link.href = smsUrl;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => document.body.removeChild(link), 100);
}

export async function sendSMS(
  phone: string,
  message: string,
  useTwilio: boolean = false
): Promise<{ success: boolean; method: 'twilio' | 'native'; error?: string }> {
  // Try Twilio first for automatic SMS sending (SOS app behavior)
  if (useTwilio && twilioConfig?.apiUrl) {
    try {
      const result = await sendSMSTwilio(phone, message);
      if (result.success) {
        return { success: true, method: 'twilio' };
      }
    } catch (error) {
      console.warn('Twilio SMS failed, falling back to native SMS:', error);
    }
  }

  // Fallback to native SMS (opens SMS app with pre-filled message)
  // This works even without internet on mobile devices (uses cellular network)
  sendSMSNative(phone, message);
  return { success: true, method: 'native' };
}

