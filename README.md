# FitCoach: go live today

Status: built and tested with sample data only. The Google Health and Gemini connections are untested on a live account.

1. **Host it (free).** Upload all files to any static HTTPS host, e.g. a GitHub Pages repository. Note the web address.
2. **Google Cloud (you, console.cloud.google.com).**
   - Create a project and enable "Google Health API".
   - Consent screen: External, status "Testing". Add your Google email as a test user.
   - Add the scopes ending in `googlehealth.activity_and_fitness.readonly`, `googlehealth.sleep.readonly`, `googlehealth.health_metrics_and_measurements.readonly`.
   - Create an OAuth client ID, type "Web application". Under Authorized JavaScript origins add your site, e.g. `https://yourname.github.io` (no path).
3. **Paste the client ID** into `config.js` and re-upload. Never paste a client secret.
4. **Phone.** Your Fitbit data must be in the Google Health app under a personal (not work) Google account.
   iPhone: open the address in Safari, Share, Add to Home Screen. Android: Chrome menu, Add to Home screen.
5. **Test:** Profile, then Data, "Connect and sync". Compare 3 days against the Google Health app.

Gemini (optional): create a free API key in Google AI Studio and enter it on the Meals tab.

To revoke access later, remove FitCoach under third-party connections in your Google Account.

## If sync fails
Google's docs do not confirm that the Health API accepts calls straight from a browser. If you see "Failed to fetch",
a small server-side relay is needed. Send the error text back. Manual entry works meanwhile.

## Before inviting other users
- Add each as a test user (maximum 100 without Google verification).
- Gemini's free tier is not allowed for users in the EEA, Switzerland or UK, and users must be 18+.
- Publish a short privacy note and check UAE rules for health data. This is not legal advice.
