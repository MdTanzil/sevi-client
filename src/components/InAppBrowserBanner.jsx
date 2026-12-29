import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";

// In-app browsers (Facebook, Messenger, Instagram, WhatsApp, LINE…)
// block the cross-site session cookie, so signing in appears to work
// but every member page fails. Detect them and tell the visitor to
// open Sevi in their real browser instead of leaving a dead flow.
const IN_APP_BROWSER_PATTERN =
  /FBAN|FBAV|FB_IAB|Instagram|Messenger|WhatsApp|Line\/|MicroMessenger|Twitter/i;

const isInAppBrowser = (userAgent = navigator.userAgent) =>
  IN_APP_BROWSER_PATTERN.test(userAgent);

const InAppBrowserBanner = () => {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || !isInAppBrowser()) return null;
  return (
    <Box sx={{ px: 2, pt: 2 }}>
      <Alert severity="warning" onClose={() => setDismissed(true)}>
        You are viewing Sevi inside another app&apos;s browser, where
        sign-in and borrowing may not work. Please open{" "}
        <strong>sevi-efc34.web.app</strong> in Chrome or your usual
        browser for the full library.
      </Alert>
    </Box>
  );
};

export default InAppBrowserBanner;
