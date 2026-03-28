const {
  AlignmentType,
  BorderStyle,
  Document,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} = require("docx");

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, color: "FFFFFF", size: 0 },
  bottom: { style: BorderStyle.NONE, color: "FFFFFF", size: 0 },
  left: { style: BorderStyle.NONE, color: "FFFFFF", size: 0 },
  right: { style: BorderStyle.NONE, color: "FFFFFF", size: 0 }
};

function createTextParagraph(text, options = {}) {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        bold: Boolean(options.bold)
      })
    ],
    spacing: {
      after: options.after ?? 120
    },
    alignment: options.alignment ?? AlignmentType.LEFT
  });
}

function createSpacer(lines = 1) {
  return new Paragraph({
    children: [new TextRun("")],
    spacing: {
      after: 120 * lines
    }
  });
}

function createSummaryTable(letterData) {
  const rows = [
    ["Openstaand bedrag", letterData.breakdown.principalFormatted, false],
    ["Incassokosten", letterData.breakdown.incassoFeeFormatted, false],
    [letterData.vatLabel, letterData.breakdown.vatFormatted, false],
    ["Totaal bij uitblijven betaling", letterData.breakdown.totalFormatted, true]
  ];

  return new Table({
    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },
    borders: NO_BORDERS,
    rows: rows.map(([label, value, bold]) => {
      return new TableRow({
        children: [
          new TableCell({
            borders: NO_BORDERS,
            width: {
              size: 72,
              type: WidthType.PERCENTAGE
            },
            children: [
              createTextParagraph(label, {
                bold,
                after: 80
              })
            ]
          }),
          new TableCell({
            borders: NO_BORDERS,
            width: {
              size: 28,
              type: WidthType.PERCENTAGE
            },
            children: [
              createTextParagraph(value, {
                bold,
                alignment: AlignmentType.RIGHT,
                after: 80
              })
            ]
          })
        ]
      });
    })
  });
}

function createLetterDocument(letterData) {
  const senderParagraphs = [
    createTextParagraph(letterData.sender.companyName, { bold: true, after: 60 }),
    ...letterData.sender.addressLines.map((line) => createTextParagraph(line, { after: 60 })),
    ...(letterData.sender.contactLine
      ? [createTextParagraph(letterData.sender.contactLine, { after: 60 })]
      : [])
  ];
  const recipientParagraphs = [
    createTextParagraph(letterData.customerName, { after: 60 }),
    ...letterData.customerAddressLines.map((line) => createTextParagraph(line, { after: 60 }))
  ];
  const bodyParagraphs = letterData.paragraphs.map((text) => createTextParagraph(text, { after: 200 }));
  const closingParagraphs = letterData.closingLines.map((line, index) =>
    createTextParagraph(line, { after: index === 0 ? 80 : 40 })
  );

  return new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Aptos",
            size: 22,
            color: "2C2C2C"
          },
          paragraph: {
            spacing: {
              line: 276
            }
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1080,
              right: 1080,
              bottom: 1080,
              left: 1080
            }
          }
        },
        children: [
          ...senderParagraphs,
          createSpacer(2),
          ...recipientParagraphs,
          createSpacer(2),
          createTextParagraph(letterData.dateLine, { after: 240 }),
          createTextParagraph(`Onderwerp: ${letterData.subject}`, {
            bold: true,
            after: 240
          }),
          createTextParagraph(letterData.salutation, { after: 220 }),
          ...bodyParagraphs,
          createSpacer(1),
          createSummaryTable(letterData),
          createSpacer(2),
          ...closingParagraphs
        ]
      }
    ]
  });
}

module.exports = {
  createLetterDocument
};
