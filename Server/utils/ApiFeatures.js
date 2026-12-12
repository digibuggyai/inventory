class ApiFeatures {
  constructor(query, queryString) {
    this.query = query;
    this.queryString = queryString;
  }

  filter() {
    const queryObj = { ...this.queryString };
    const exculedObjList = ["limit", "page", "sort", "fields"];
    exculedObjList.forEach((el) => delete queryObj[el]);
    if (queryObj.startDates) {
      console.log("this ran");

      const filter = queryObj.startDates;

      if (typeof filter === "object" && filter !== null) {
        const operator = Object.keys(filter)[0];

        queryObj.startDates[operator] = new Date(filter[operator]);
      } else {
        queryObj.startDates = new Date(filter);
      }

      console.log(queryObj);
    }
    let queryStr = JSON.stringify(queryObj);
    queryStr = queryStr.replace(/\b(gte|gt|lte|lt)\b/g, (match) => `$${match}`); //Add global g
    this.query = this.query.find(JSON.parse(queryStr));
    return this;
  }

  sort() {
    if (this.queryString.sort) {
      const sortBy = this.queryString.sort.split(",").join(" ");
      this.query.sort(sortBy);
    } else {
      this.query.sort("-createdAt");
    }
    return this;
  }

  limitFields() {
    if (this.queryString.fields) {
      const fields = this.queryString.fields.split(",").join(" ");
      this.query.select(fields);
    } else {
      this.query.select("-__v");
    }
    return this;
  }

  pagination() {
    const page = this.queryString.page * 1 || 1;
    const limit = this.queryString.limit * 1 || 100;
    const skip = (page - 1) * limit;
    this.query = this.query.skip(skip).limit(limit);
    return this;
  }

  populate(popOptions) {
    if (popOptions) {
      this.query = this.query.populate(popOptions);
    }
    return this;
  }
}
module.exports = ApiFeatures;
