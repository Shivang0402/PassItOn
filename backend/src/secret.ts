const secret = process.env.JWT_SECRET;
if (!secret || secret.trim().length < 32) {
  throw new Error("Configure JWT_SECRET with at least 32 random characters.");
}
const validated: string = secret;
export default validated;
