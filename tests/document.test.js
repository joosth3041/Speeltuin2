const test = require("node:test");
const assert = require("node:assert/strict");

const JSZip = require("jszip");
const { Packer } = require("docx");

const { createLetterDocument } = require("../src/lib/docxGenerator");
const { buildLetterData } = require("../src/lib/letterTemplate");

const senderConfig = {
  companyName: "Fysiotherapie De Gracht",
  addressLines: ["Keizersgracht 10", "1015 CJ Amsterdam"],
  contactLine: "T 020 987 65 43 | E administratie@degracht.nl",
  paymentInstruction: "overmaken op IBAN NL00BANK0123456789 ten name van Fysiotherapie De Gracht",
  place: "Amsterdam",
  signatoryName: "Administratie",
  signatoryTitle: "Fysiotherapie De Gracht"
};

test("gegenereerde docx bevat de ingevulde klant- en factuurgegevens", async () => {
  const letterData = buildLetterData({
    formData: {
      customerName: "Jan Jansen",
      customerAddress: "Dorpsstraat 7\n1234 AB Utrecht",
      invoiceNumber: "2026-014",
      outstandingAmount: "145,00"
    },
    senderConfig,
    createdAt: new Date("2026-03-26T12:00:00.000Z")
  });
  const document = createLetterDocument(letterData);
  const buffer = await Packer.toBuffer(document);
  const zip = await JSZip.loadAsync(buffer);
  const documentXml = await zip.file("word/document.xml").async("string");

  assert.match(documentXml, /Fysiotherapie De Gracht/);
  assert.match(documentXml, /Jan Jansen/);
  assert.match(documentXml, /2026-014/);
  assert.match(documentXml, /145,00/);
  assert.doesNotMatch(documentXml, /\{\{/);
});

test("custom template tekst uit config wordt ingevuld in de brief", () => {
  const letterData = buildLetterData({
    formData: {
      customerName: "Lisa Smit",
      customerAddress: "Parklaan 2\n1234 AB Utrecht",
      invoiceNumber: "2026-099",
      outstandingAmount: "57,50"
    },
    senderConfig: {
      ...senderConfig,
      template: {
        subject: "Herinnering factuur {{invoiceNumber}}",
        salutation: "Beste {{customerName}},",
        body: "Het openstaande bedrag is {{principalFormatted}}.\n\nTotaal na kosten: {{totalFormatted}}.",
        closingGreeting: "Hartelijke groet,"
      }
    },
    createdAt: new Date("2026-03-26T12:00:00.000Z")
  });

  assert.equal(letterData.subject, "Herinnering factuur 2026-099");
  assert.equal(letterData.salutation, "Beste Lisa Smit,");
  assert.equal(letterData.paragraphs.length, 2);
  assert.match(letterData.paragraphs[0], /57,50/);
  assert.match(letterData.paragraphs[1], /105,90/);
  assert.equal(letterData.closingLines[0], "Hartelijke groet,");
});

test("nederlandstalige placeholders worden ook ingevuld", () => {
  const letterData = buildLetterData({
    formData: {
      customerName: "Eva van Dijk",
      customerAddress: "Stationsweg 8\n3811 ML Amersfoort",
      invoiceNumber: "FYS-7781",
      outstandingAmount: "89,00"
    },
    senderConfig: {
      ...senderConfig,
      template: {
        subject: "Herinnering {{factuurnummer}}",
        salutation: "Beste {{klantnaam}},",
        body: "De hoofdsom is {{hoofdsom}}.\n\nNa kosten wordt dit {{totaal}}.",
        closingGreeting: "Met vriendelijke groet,"
      }
    },
    createdAt: new Date("2026-03-26T12:00:00.000Z")
  });

  assert.equal(letterData.subject, "Herinnering FYS-7781");
  assert.equal(letterData.salutation, "Beste Eva van Dijk,");
  assert.match(letterData.paragraphs[0], /89,00/);
  assert.match(letterData.paragraphs[1], /137,40/);
});

test("enkele accolades en veelgemaakte placeholder-typo worden ook ingevuld", () => {
  const letterData = buildLetterData({
    formData: {
      customerName: "Piet Bakker",
      customerAddress: "Laan 1\n1234 AB Zwolle",
      invoiceNumber: "ABC-55",
      outstandingAmount: "60,00"
    },
    senderConfig: {
      ...senderConfig,
      template: {
        subject: "14 dagen brief {factuurnnummer}",
        salutation: "Beste {klantnaam},",
        body: "Factuur {factuurnnummer} staat nog open voor {hoofdsom}.",
        closingGreeting: "Groet,"
      }
    },
    createdAt: new Date("2026-03-26T12:00:00.000Z")
  });

  assert.equal(letterData.subject, "14 dagen brief ABC-55");
  assert.equal(letterData.salutation, "Beste Piet Bakker,");
  assert.match(letterData.paragraphs[0], /ABC-55/);
  assert.match(letterData.paragraphs[0], /60,00/);
});
