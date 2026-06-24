// Backend Configuration
const dotenv = require('dotenv');
dotenv.config();

const MODE = "COLLEGE"; // "COLLEGE"

const getAppConfig = () => {
    return {
        APP_NAME: process.env.APP_NAME || "UniPark",
        ID_LABEL: "Faculty ID",
        EXTRA_FIELDS: ["department"],
        REQUIRED_FIELDS: ["member_id", "department"]
    };
};

module.exports = {
    MODE,
    APP_CONFIG: getAppConfig()
};
