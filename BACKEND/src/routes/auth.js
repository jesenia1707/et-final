const express = require("express");
const validate = require("../middleware/validate");
const { loginSchema } = require("../validations/auth");
const { loginHandler } = require("./users");

const router = express.Router();

router.post("/login", validate(loginSchema), loginHandler);

module.exports = router;
