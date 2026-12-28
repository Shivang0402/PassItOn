import "dotenv/config";
import app from "./app.ts";
import connectDatabase from "./config/database.ts";

const PORT = Number(process.env.PORT || 3000);

connectDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});
