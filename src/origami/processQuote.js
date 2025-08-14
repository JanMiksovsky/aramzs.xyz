const slugger = require("../../bin/slugger");
var crypto = require("crypto");
require("dotenv").config();

function Quote(quoteObj) {
	this.sourceTitle = "";
	this.cite = {
		name: "",
		href: "",
	}; // author
	this.blockquote = "";
	this.createdDate = new Date().toISOString();
	this.publishDate = new Date().toISOString();
	this.location = 0;
	this.type = "quote";
	this.handedFrom = "Kindle";
	this.referringUri = false;
	this.notes = [];
	this.publish = true;
	this.slug = false;
	this.tags = ["Quote"];
	Object.assign(this, quoteObj);
	var quoteHasContent = false;
	if (
		quoteObj.hasOwnProperty("blockquote") &&
		quoteObj.blockquote.length > 3
	) {
		quoteHasContent = true;
	}
	if (!quoteHasContent) {
		this.publish = false;
	}
  if (this.hasOwnProperty("page")){
    this.pageNum = this.page;
    delete this.page;
  }
}

function readwiseReformatQuote(clipping) {
	// console.log("Clipping", clipping);
  var isKindle = clipping['Location Type'] === "location" && clipping['Amazon Book ID'].length > 0;
	var quoteObj = {
		sourceTitle: clipping["Book Title"],
		cite: { 
      name: clipping["Book Author"],
      href: false 
    },
		blockquote: clipping.Highlight,
		location: clipping['Location Type'] === "location" ? clipping.Location : null,
		page: null,
		createdDate: clipping["Highlighted at"],
    date: new Date(clipping["Highlighted at"]).toISOString(),
		// publishDate: null,
		annotationType: "Highlight",
		notes: clipping.Note ? [clipping.Note] : [],
		publish: clipping.publish ? clipping.publish : true,
    tags: clipping["Document tags"] ? clipping["Document tags"].split(',') : [],
	};
  if (!isKindle){
    quoteObj.handedFrom = "Pocket";
  }
	// console.log("Readwise transformed", clipping, quoteObj);
	return quoteObj;
}
/**
 * 	{
		"BookTitle": "Reality Is Broken: Why Games Make Us Better and How They Can Change the World",
		"BookAuthor": "Jane McGonigal",
		"Content": "Playing World of Warcraft is such a satisfying job, gamers have collectively spent 5.93 million years doing it.",
		"Location": "891",
		"Page": "",
		"CreatedKindle": "2015-05-26T04:00:00",
		"CreatedWebsite": "2024-03-10T17:53:21.203",
		"AnnotationType": "Highlight",
		"Notes": [
			"Players have collectively spent 5.93 million years playing World of Warcraft."
		],
		"publish": false
	},
 */

function generateFileSlug(quoteObj) {
	var slugCommonWordsRemoved = quoteObj.blockquote
		.replace(" the ", " ")
    .replace(" The ", " ")
		.replace(" and ", " ")
    .replace(" but ", " ")
    .replace(" But ", " ")
		.replace(" if ", " ")
		.replace(" a ", " ")
    .replace(" A ", " ")
		.replace(" of ", " ")
		.replace(" or ", " ")
    .replace(" his ", " ")
    .replace(" her ", " ")
    .replace(" you ", " ")
    .replace(" with ", " ")
    .replace(" then ", " ")
    .replace(" I ", " ")
    .replace(" we ", " ")
		.replace(" in ", " ");
	var slugCandidate = slugCommonWordsRemoved.split(" ").slice(0, 5).join(" ");
	var slug = slugger(slugCandidate);
	return slug + "-" + quoteObj.id.slice(0, 5);
}

function idGen(quoteObj) {
	var pieces = [quoteObj.blockquote, quoteObj.cite];
	if (quoteObj.sourceTitle && quoteObj.sourceTitle.length > 0) {
		pieces.push(quoteObj.sourceTitle);
	}
	var idCandidate = pieces.join("-");
	return crypto.createHash("md5").update(idCandidate).digest("hex");
}

function quoteObjCreator(quoteObj) {
	var quote = new Quote(quoteObj);
    // console.log('Quote', quote);
    quote.sourceSlug = '';
    quote.id = idGen(quote);
    quote.slug = generateFileSlug(quote);
    // Some quotes are too long to be used as a title. Let's split it out at 10 words. 
    var ending = quote.blockquote.split(" ").length > 10 ? "..." : "";
    quote.title =
      quote.blockquote.split(" ").slice(0, 10).join(" ") + ending;
    if (quote.sourceTitle && quote.sourceTitle.length > 0) {
      quote.title = quote.title + " - " + quote.sourceTitle;
      var titleSlug = slugger(quote.sourceTitle);
      quote.sourceSlug = titleSlug;
    }
    if (quote.blockquote.split(" ").length < 2){
      quote.publish = false;
    }
    quote.content = `
> ${quote.blockquote}`;
    // console.log("Quote Obj", quote);
    return quote;
}

module.exports = (rawQuote) => quoteObjCreator(readwiseReformatQuote(rawQuote));
