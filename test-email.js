require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'support.mindbloom@gmail.com',
    pass: 'ozqr ngoz dsbi wsan'
  }
});

async function main() {
  try {
    let info = await transporter.sendMail({
      from: '"Test" <support.mindbloom@gmail.com>',
      to: 'support.mindbloom@gmail.com',
      subject: "Hello ✔",
      text: "Hello world?",
      html: "<b>Hello world?</b>",
    });
    console.log("Message sent: %s", info.messageId);
  } catch (error) {
    console.error("Error occurred:", error);
  }
}

main();
