const fs = require("fs");
const cheerio = require("cheerio");
const Component = require("../Componet");
const AppError = require("../../AppError");
class Monitor extends Component {
  constructor(session) {
    super(session, "monitors", "monitors");
  }

  // DigiBuggy has no unique_id for monitors, so we match by name.
  // Our unique_id for a monitor is just name;
  async findProduct(category, query) {
    // the monitors page is plain HTML with every row, there is no JSON list
    const resp = await this.httpClient.get(category);
    const $ = cheerio.load(resp.data);
    const norm = (v) =>
      String(v ?? "")
        .trim()
        .toLowerCase();

    const rows = $("#monitors_table tbody tr").filter(
      (i, row) => norm($(row).find("td").eq(1).text()) === norm(query),
    );
    if (rows.length === 0) return null;
    // some names are repeated on DigiBuggy, never guess which one to change
    if (rows.length > 1) {
      throw new AppError(
        `${rows.length} monitors have this name on DigiBuggy`,
        409,
      );
    }

    const cells = rows.first().find("td");
    // put our unique_id on the row so deleteProduct / createIndividualProduct work
    return {
      id: cells.eq(4).find(".save-price-btn").attr("data-id"),
      name: cells.eq(1).text().trim(),
      unique_id: query,
      status: cells.eq(5).html(),
      individual_product: cells.eq(6).html(),
      actions: cells.eq(7).html(),
    };
  }

  async create({
    name,
    brand_id,
    mrp_price,
    sale_price,
    screen_size,
    resolution,
    imagePath = null,
  } = {}) {
    const requiredFields = {
      name,
      brand_id,
      mrp_price,
      sale_price,
      screen_size,
      resolution,
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([key, value]) => value == null || value === "")
      .map(([key]) => key);

    if (missingFields.length > 0) {
      throw new AppError(
        `Missing required Monitor fields: ${missingFields.join(", ")}`,
        400,
      );
    }
    const { token, action } = await this.getForm(`${this.category}/create`);
    const body = this.createFormData(token);

    if (imagePath) {
      body.append("image", fs.createReadStream(imagePath));
    }

    body.append("name", name);
    body.append("screen_size", screen_size);
    body.append("resolution", resolution);
    body.append("mrp_price", String(mrp_price));
    body.append("sale_price", String(sale_price));
    body.append("brand_id", String(brand_id));

    const response = await this.submitForm(action, body);
    if (response.data.success !== true) {
      throw new AppError(
        response.data.message || "Monitor creation failed",
        502,
      );
    }
  }

  async edit({
    name,
    brand_id,
    old_unique_id, // old name
    mrp_price,
    sale_price,
    screen_size,
    resolution,
    imagePath = null,
  } = {}) {
    const requiredFields = {
      name,
      brand_id,
      old_unique_id,
      mrp_price,
      sale_price,
      screen_size,
      resolution,
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([key, value]) => value == null || value === "")
      .map(([key]) => key);

    if (missingFields.length) {
      throw new AppError(
        `Missing required Monitor fields: ${missingFields.join(", ")}`,
        400,
      );
    }
    const { id } = await this.searchProduct(this.category, old_unique_id);
    const { token } = await this.getForm(`${this.category}/${id}/edit`);

    const body = this.createFormData(token);

    body.append("_method", "PUT");

    if (imagePath) {
      body.append("image", fs.createReadStream(imagePath));
    }

    body.append("name", name);
    body.append("mrp_price", String(mrp_price));
    body.append("sale_price", String(sale_price));
    body.append("brand_id", String(brand_id));
    body.append("screen_size", screen_size);
    body.append("resolution", resolution);

    const resp = await this.submitForm(`${this.category}/${id}`, body);
    if (!resp.data.includes("updated successfully.")) {
      throw new AppError("Something Went Wrong", 502);
    }
  }

  async stock(unique_id) {
    const product = await this.searchProduct(this.category, unique_id);
    await this.stockUpdate(product);
  }

  // overrides Component.stockUpdate: the monitors page has no availability form,
  // only the text "In Stock" / "Out Of Stock", so we read it and send the opposite
  async stockUpdate(product) {
    const $ = cheerio.load(product.individual_product || "");
    const form = $('form[action*="/individual/products/status"]');
    const id = form.find('input[name="id"]').val();
    const token = form.find('input[name="_token"]').val();
    if (!id || !token) {
      throw new AppError(
        "Create Indiviual Product to make Changes on DigiBuggy Site",
        502,
      );
    }

    const text = $.text().toLowerCase();
    const isOut = text.includes("out of stock");
    if (!isOut && !text.includes("in stock")) {
      throw new AppError("Could not read the stock from DigiBuggy", 502);
    }

    const body = this.createFormData(token);
    body.append("id", id);
    body.append("availability", isOut ? "in_stock" : "out_of_stock");

    const response = await this.httpClient.post(
      "/individual/products/availability",
      body,
      { headers: body.getHeaders() },
    );
    if (response.status != 200) {
      throw new AppError("Product Stock Not Updated Successfully", 502);
    }
  }

  async delete(unique_id) {
    const product = await this.searchProduct(this.category, unique_id);
    await this.deleteProduct(product);
  }
  async page(unique_id) {
    const product = await this.searchProduct(this.category, unique_id);
    return await this.createIndividualProduct(this.category, product);
  }
  // monitors use /updatePrice, not /update-price like the other categories
  async price(unique_id, mrp_price, sale_price) {
    if (!mrp_price || !sale_price) {
      throw new AppError("MRP and Sale Price are required", 400);
    }
    const product = await this.searchProduct(this.category, unique_id);
    const token = cheerio
      .load(product.status || "")('input[name="_token"]')
      .val();
    if (!token) {
      throw new AppError("CSRF token not found", 502);
    }
    const body = new URLSearchParams({
      _token: token,
      id: String(product.id),
      mrp_price: String(mrp_price),
      sale_price: String(sale_price),
    });
    const resp = await this.httpClient.post(
      `/${this.category}/updatePrice`,
      body,
      { headers: { "X-Requested-With": "XMLHttpRequest" } },
    );
    if (!resp.data.success) {
      throw new AppError(resp.data.message || "Price not updated", 502);
    }
    return resp.data;
  }
}
module.exports = Monitor;
