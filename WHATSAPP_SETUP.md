# How to Configure WhatsApp Messaging

The parking violation notification system uses the **WhatsApp Cloud API** (by Meta) to send messages. Follow these steps to set it up:

## Step 1: Create a Meta Developer Account
1. Go to [developers.facebook.com](https://developers.facebook.com/).
2. Log in with your Facebook account.
3. Click **My Apps** -> **Create App**.
4. Select **Other** -> **Next**.
5. Select **Business** -> **Next**.
6. Enter an App Name (e.g., "Parking Alerts") and create the app.

## Step 2: Add WhatsApp Product
1. On your App Dashboard, scroll down to find **WhatsApp** and click **Set up**.
2. Select a Meta Business Account (or create one).
3. You will be redirected to the **Getting Started** page.

## Step 3: Get Temporary Credentials (for Testing)
On the **WhatsApp > API Setup** page, you will see:
- **Temporary Access Token**: Copy this string.
- **Phone Number ID**: Copy this number (e.g., `10056637...`).

## Step 4: Configure Your Backend
1. Open the file `backend/.env`.
2. Paste the values you copied:

```ini
WHATSAPP_PHONE_NUMBER_ID=1234567890
WHATSAPP_ACCESS_TOKEN=EAAG...
```

3. Restart your backend server (`npm start`).

## Step 5: Send a Test Message
1. In the Meta Dashboard, scroll to "Step 2: Send messages with the API".
2. Add your **personal phone_number** to the "To" field and verify it (you will receive a code).
   - *Note: In development mode, you can only send messages to verified numbers.*
3. Go to your Parking Software -> **Security Dashboard** or **Wrong Parking Page**.
4. Search for a vehicle (ensure it has your verified phone number).
5. Send a violation notification.

## Step 6: Go Live (Optional)
To send messages to any number:
1. You must add a real phone number in the Meta Dashboard.
2. You must verify your business.
3. You must switch your app to "Live" mode.

## Step 7: Pricing & Maintenance (Commercial Deployment)
1.  **WhatsApp Pricing**: Meta charges per **24-hour business-initiated conversation**. 
    -   *Utility Conversations*: Approximately **₹0.80 to ₹1.10** per conversation (India region).
    -   *Free Tier*: The first **1,000 service conversations** per month are free for each Meta Business Account. This is usually enough for a pilot project.
2.  **Maintenance**:
    -   **Who Pays?**: The Business Account owner (e.g., the College Principal’s office or the RWA Management) must link a credit card to the Meta Developer account.
    -   **Usage Monitoring**: Admins can check their real-time usage and balance in the **Meta Business Suite > Billing** section.
3.  **Access Tokens**: For a permanent system, use a **System User Access Token** set to "Never Expire" to prevent the software from losing connectivity every 60 days.
