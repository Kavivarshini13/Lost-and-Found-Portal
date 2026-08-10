const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

app.use(cors());
app.use(express.json());

/* 🟢 CONNECT MONGODB */
mongoose.connect("mongodb://127.0.0.1:27017/lostfound")
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.log("❌ DB Error:", err));

/* 🟢 SCHEMA */
const itemSchema = new mongoose.Schema({
  name: String,          // 👤 person name
  phone: String,         // 📞 phone number
  email: String,         // 📧 email
  item: String,          // 📦 item name
  category: String,
  description: String,   // 📝 description
  location: String,
  date: String,
  type: String,          // "lost" or "found"
  status: {
    type: String,
    default: "pending"
  },
  reward: {
    type: Number,
    default: 0
  }
});

const Item = mongoose.model("Item", itemSchema);

/* 🟢 ROUTES */

// 🔹 Test route
app.get("/", (req, res) => {
  res.send("🚀 Server running successfully");
});

// 🔹 Add item + match check
app.post("/add-item", async (req, res) => {
  try {

    console.log("📩 RECEIVED DATA:", req.body); // 🔥 DEBUG

    if (!req.body.phone || !req.body.item) {
      return res.status(400).json({ status: "ERROR", message: "Phone and item are required." });
    }

    if (!req.body.date) {
      req.body.date = new Date().toLocaleDateString();
    }

    if (!req.body.status) {
      req.body.status = "pending";
    }

    // Save new item
    const newItem = new Item(req.body);
    await newItem.save();

    // Find opposite type (lost ↔ found)
    const oppositeType = req.body.type === "lost" ? "found" : "lost";

    // Match logic
    const match = await Item.findOne({
      category: req.body.category,
      location: req.body.location,
      type: oppositeType
    });

    if (match) {
      await Item.findByIdAndUpdate(match._id, { status: "matched" });
      await Item.findByIdAndUpdate(newItem._id, { status: "matched" });
      console.log("🎉 MATCH FOUND:", match);
      res.json({ status: "MATCH_FOUND", match: match.toObject(), item: newItem.toObject() });
    } else {
      res.json({ status: "NO_MATCH" });
    }

  } catch (error) {
    console.log("❌ ERROR:", error);
    res.status(500).json({ status: "ERROR", message: "Server error" });
  }
});

// 🔹 Get all items
app.get("/items", async (req, res) => {
  try {
    const data = await Item.find();
    res.json(data);
  } catch (error) {
    console.log("❌ FETCH ERROR:", error);
    res.status(500).json({ error: "Error fetching data" });
  }
});

// 🔹 Get broken-out lost/found items for dashboard and homepage
app.get("/get-items", async (req, res) => {
  try {
    const items = await Item.find();
    const lostItems = items.filter(item => item.type === "lost");
    const foundItems = items.filter(item => item.type === "found");
    res.json({ lostItems, foundItems });
  } catch (error) {
    console.log("❌ FETCH ERROR:", error);
    res.status(500).json({ error: "Error fetching data" });
  }
});

/* 🟢 START SERVER */
// 🔹 Update item status (admin action)
app.put("/item-status", async (req, res) => {
  try {
    const { ids, status } = req.body;
    if (!ids || !status) {
      return res.status(400).json({ error: "Item ids and status are required." });
    }

    const idArray = Array.isArray(ids) ? ids : [ids];
    const result = await Item.updateMany(
      { _id: { $in: idArray } },
      { status }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ error: "No items updated." });
    }

    res.json({ status: "OK" });
  } catch (error) {
    console.log("❌ STATUS UPDATE ERROR:", error);
    res.status(500).send("Error updating status");
  }
});

app.listen(5000, () => {
  console.log("🚀 Server running on port 5000");
});