const mongoose = require("mongoose");
const Component = require("./componentModel");

const motherboardSchema = new mongoose.Schema({
  socket: {
    socketName: {
      type: String,
      required: [true, "Socket Name field can't be empty"],
    },
    socket_id: {
      type: Number,
      required: [true, "Socket Id field can't be empty"],
    },
  },
  chipset: {
    type: String, // "h610 , b650 , z790"
    required: [true, "Chipset field can't be empty"],
    lowercase: true,
  },
  ramType: {
    typeName: {
      type: String,
      required: [true, "Ram Type field can't be empty"],
    },
    type_id: {
      type: Number,
      required: [true, "Ram Type Id field can't be empty"],
    },
  },
});

motherboardSchema.pre("save", function () {
  this.unique_id = `${this.brand.name}-${this.name}-${this.ramType.type_id}-${this.socket.socketName}-${this.chipset}`;
});

const Motherboard = Component.discriminator("motherboard", motherboardSchema);
module.exports = Motherboard;
