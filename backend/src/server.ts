import "dotenv/config";
import { RosterEvent, StudentRecord } from "./models/StudentRecord.ts";
import User from "./models/User.ts";
import Notification from "./models/Notification.ts";
import { expireReservations } from "./services/reservations.ts";
import { seedDemo } from "./services/demo.ts";
import app from "./app.ts";
import connectDatabase from "./config/database.ts";

const PORT = Number(process.env.PORT || 3000);

connectDatabase().then(async () => {
  const hello = await User.db.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw new Error(
      "Student registration requires MongoDB transactions. Configure a replica set in MONGO_URI.",
    );
  await Promise.all([User.init(), StudentRecord.init(), RosterEvent.init(), Notification.init()]);
  await seedDemo();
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
