// Exchange the Firebase sign-in for the server session cookie. The
// server verifies the Firebase ID token and takes the email from it,
// so the client sends the token, never a bare email address.
export const postSessionToken = async (axios, user) => {
  if (!user) return;
  const idToken = await user.getIdToken();
  await axios.post("/jwt", { idToken });
};
