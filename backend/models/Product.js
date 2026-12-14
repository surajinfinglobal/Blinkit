const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    platform: {
      type: String,
      required: true,
      trim: true,
    },
    externalId: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      default: "",
      trim: true,
    },
    category: {
      type: String,
      default: "",
      trim: true,
    },
    brand: {
      type: String,
      default: "",
      trim: true,
    },
    queryTerms: {
      type: [String],
      default: [],
    },
    rawData: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  { timestamps: true, collection: 'products' }
);

productSchema.index({ platform: 1, externalId: 1 }, { unique: true });
productSchema.index({ platform: 1, queryTerms: 1 });

module.exports = mongoose.model('Product', productSchema);
