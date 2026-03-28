const { calculateBreakdown, parseEuroInput, VAT_RATE_BPS } = require("./calculation");
const { ValidationError } = require("./errors");
const { formatDateNl, formatEuro } = require("./format");

const DEFAULT_TEMPLATE = {
  subject: "14-dagenbrief inzake factuur {{factuurnummer}}",
  salutation: "Geachte heer/mevrouw,",
  body: [
    "Uit onze administratie blijkt dat factuur {{factuurnummer}} nog niet is voldaan. Het openstaande bedrag bedraagt {{hoofdsom}}.",
    "Wij verzoeken u vriendelijk om dit bedrag alsnog binnen 14 dagen nadat deze brief bij u is bezorgd aan ons te betalen.",
    "Als uw betaling niet binnen deze termijn is ontvangen, bent u naast de hoofdsom ook buitengerechtelijke incassokosten verschuldigd. Deze kosten bedragen {{incassokosten}}, vermeerderd met {{btwLabelKlein}} van {{btw}}. Het totaal verschuldigde bedrag komt dan uit op {{totaal}}.",
    "{{betaalinstructieZin}}",
    "Heeft u inmiddels betaald of wilt u een betalingsregeling bespreken? Neem dan zo spoedig mogelijk contact met ons op."
  ].join("\n\n"),
  closingGreeting: "Met vriendelijke groet,"
};

function normalizeSingleLine(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeAddressLines(value) {
  return String(value ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function normalizeMultilineText(value) {
  return String(value ?? "")
    .replace(/\r/g, "")
    .trim();
}

function splitTemplateParagraphs(value) {
  return normalizeMultilineText(value)
    .split(/\n\s*\n/g)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);
}

function renderTemplateString(template, variables) {
  return String(template).replace(/{{\s*([a-zA-Z0-9_]+)\s*}}|{\s*([a-zA-Z0-9_]+)\s*}/g, (match, doubleKey, singleKey) => {
    const key = doubleKey || singleKey;

    if (Object.prototype.hasOwnProperty.call(variables, key)) {
      return String(variables[key]);
    }

    return match;
  });
}

function normalizeSenderConfig(senderConfig) {
  if (!senderConfig || typeof senderConfig !== "object") {
    throw new Error("De praktijkconfig ontbreekt of is ongeldig.");
  }

  const companyName = normalizeSingleLine(senderConfig.companyName);
  const addressLinesInput = Array.isArray(senderConfig.addressLines)
    ? senderConfig.addressLines
    : normalizeAddressLines(senderConfig.addressLines);
  const addressLines = addressLinesInput
    .map((line) => normalizeSingleLine(line))
    .filter(Boolean);
  const place = normalizeSingleLine(senderConfig.place);
  const paymentInstruction = normalizeSingleLine(senderConfig.paymentInstruction);
  const signatoryName = normalizeSingleLine(senderConfig.signatoryName || companyName);
  const signatoryTitle = normalizeSingleLine(senderConfig.signatoryTitle || "");
  const contactLine = normalizeSingleLine(senderConfig.contactLine || "");
  const templateInput = senderConfig.template || {};
  const template = {
    subject: normalizeSingleLine(templateInput.subject || DEFAULT_TEMPLATE.subject),
    salutation: normalizeSingleLine(templateInput.salutation || DEFAULT_TEMPLATE.salutation),
    body: normalizeMultilineText(templateInput.body || DEFAULT_TEMPLATE.body),
    closingGreeting: normalizeSingleLine(
      templateInput.closingGreeting || DEFAULT_TEMPLATE.closingGreeting
    )
  };

  if (!companyName || addressLines.length === 0 || !place || !template.body) {
    throw new Error("De praktijkconfig mist verplichte velden.");
  }

  return {
    companyName,
    addressLines,
    contactLine,
    paymentInstruction,
    place,
    signatoryName,
    signatoryTitle,
    template
  };
}

function slugify(rawValue, fallback) {
  const value = normalizeSingleLine(rawValue)
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return value || fallback;
}

function buildLetterData({ formData, senderConfig, createdAt = new Date() }) {
  const sender = normalizeSenderConfig(senderConfig);
  const customerName = normalizeSingleLine(formData?.customerName);
  const customerAddressLines = normalizeAddressLines(formData?.customerAddress);
  const invoiceNumber = normalizeSingleLine(formData?.invoiceNumber);
  const errors = {};

  if (!customerName) {
    errors.customerName = "Vul de naam van de klant in.";
  }

  if (customerAddressLines.length === 0) {
    errors.customerAddress = "Vul het adres van de klant in.";
  }

  if (!invoiceNumber) {
    errors.invoiceNumber = "Vul het factuurnummer in.";
  }

  let principalCents = 0;

  try {
    principalCents = parseEuroInput(formData?.outstandingAmount);
  } catch (error) {
    errors.outstandingAmount = error.message;
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError("Het formulier is nog niet compleet.", errors);
  }

  const breakdown = calculateBreakdown(principalCents);
  const dateLine = `${sender.place}, ${formatDateNl(createdAt)}`;
  const vatLabel = `${VAT_RATE_BPS / 100}% btw over incassokosten`;
  const paymentSentence = sender.paymentInstruction
    ? `U kunt het openstaande bedrag ${sender.paymentInstruction}. Vermeld daarbij factuurnummer ${invoiceNumber}.`
    : `Vermeld bij uw betaling factuurnummer ${invoiceNumber}.`;
  const templateVariables = {
    companyName: sender.companyName,
    praktijknaam: sender.companyName,
    customerName,
    klantnaam: customerName,
    invoiceNumber,
    factuurnummer: invoiceNumber,
    factuurnnummer: invoiceNumber,
    principalFormatted: formatEuro(breakdown.principalCents),
    hoofdsom: formatEuro(breakdown.principalCents),
    incassoFeeFormatted: formatEuro(breakdown.incassoFeeCents),
    incassokosten: formatEuro(breakdown.incassoFeeCents),
    vatFormatted: formatEuro(breakdown.vatCents),
    btw: formatEuro(breakdown.vatCents),
    totalFormatted: formatEuro(breakdown.totalCents),
    totaal: formatEuro(breakdown.totalCents),
    vatLabel,
    vatLabelLower: vatLabel.toLowerCase(),
    btwLabel: vatLabel,
    btwLabelKlein: vatLabel.toLowerCase(),
    paymentInstruction: sender.paymentInstruction,
    betaalinstructie: sender.paymentInstruction,
    paymentInstructionSentence: paymentSentence,
    betaalinstructieZin: paymentSentence,
    place: sender.place,
    plaats: sender.place,
    date: formatDateNl(createdAt),
    datum: formatDateNl(createdAt),
    dateLine,
    datumregel: dateLine,
    contactLine: sender.contactLine,
    contactregel: sender.contactLine,
    signatoryName: sender.signatoryName,
    ondertekenaar: sender.signatoryName,
    signatoryTitle: sender.signatoryTitle,
    ondertekenaarTitel: sender.signatoryTitle
  };
  const subject = renderTemplateString(sender.template.subject, templateVariables);
  const salutation = renderTemplateString(sender.template.salutation, templateVariables);
  const paragraphs = splitTemplateParagraphs(
    renderTemplateString(sender.template.body, templateVariables)
  );
  const closingGreeting = renderTemplateString(
    sender.template.closingGreeting,
    templateVariables
  );

  return {
    customerName,
    customerAddressLines,
    invoiceNumber,
    sender,
    subject,
    salutation,
    paragraphs,
    closingLines: [closingGreeting, sender.signatoryName, sender.signatoryTitle].filter(Boolean),
    dateLine,
    vatLabel,
    breakdown: {
      ...breakdown,
      principalFormatted: formatEuro(breakdown.principalCents),
      incassoFeeFormatted: formatEuro(breakdown.incassoFeeCents),
      vatFormatted: formatEuro(breakdown.vatCents),
      totalFormatted: formatEuro(breakdown.totalCents)
    },
    fileStem: `14-dagenbrief_${slugify(invoiceNumber, "factuur")}_${slugify(
      customerName,
      "klant"
    )}`
  };
}

module.exports = {
  buildLetterData,
  normalizeSenderConfig,
  DEFAULT_TEMPLATE
};
