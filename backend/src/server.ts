import "dotenv/config";
import { expireReservations } from "./services/reservations.ts";
import app from "./app.ts";
import connectDatabase from "./config/database.ts";

const PORT = Number(process.env.PORT || 3000);

connectDatabase().then(() => {
  const sweep = async () => {
    try {
      await expireReservations();
    } catch (error) {
      console.error("Reservation expiry failed", error);
    } finally {
      setTimeout(sweep, 60_000).unref();
    }
  };
  void sweep();
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});
