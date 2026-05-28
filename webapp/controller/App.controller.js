sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/m/MessageToast"
], function(Controller, JSONModel, MessageToast) {
	"use strict";

	return Controller.extend("Display_Credit_Account_Data.controller.App", {

		onInit: function() {
			this._oUiModel = new JSONModel({
				accounts: [],
				filteredAccounts: [],
				exceptions: [],
				exceptionsCount: 0,
				topOverdue: [],
				selectedAccount: {},
				kpis: {},
				riskDistribution: [],
				utilizationDistribution: [],
				segmentExposure: [],
				filters: {
					search: "",
					businessPartner: "",
					segment: "",
					country: "",
					risk: "",
					blockReason: "",
					currency: "",
					minUtilization: 0
				},
				businessPartnerOptions: [{ key: "", text: "All Business Partners" }],
				segmentOptions: [{ key: "", text: "All Credit Segments" }],
				countryOptions: [{ key: "", text: "All Countries" }],
				riskOptions: [{ key: "", text: "All Risk Classes" }],
				blockReasonOptions: [{ key: "", text: "All Block Reasons" }],
				currencyOptions: [{ key: "", text: "All Currencies" }]
			});
			this.getView().setModel(this._oUiModel, "ui");
			this._loadAccounts();
			this._loadBusinessPartnerValueHelp();
		},

		onRefresh: function() {
			this._loadAccounts();
			this._loadBusinessPartnerValueHelp();
		},

		onSearch: function(oEvent) {
			var sValue = oEvent.getParameter("newValue");
			if (sValue === undefined) {
				sValue = oEvent.getParameter("query");
			}
			this._oUiModel.setProperty("/filters/search", sValue || "");
			this._applyFilters();
		},

		onFilterChange: function() {
			this._applyFilters();
		},

		onApplyOver80: function() {
			this._oUiModel.setProperty("/filters/minUtilization", 80);
			this.byId("mainTabs").setSelectedKey("accounts");
			this._applyFilters();
		},

		onApplyOver90: function() {
			this._oUiModel.setProperty("/filters/minUtilization", 90);
			this._applyFilters();
		},

		onClearFilters: function() {
			this._oUiModel.setProperty("/filters", {
				search: "",
				businessPartner: "",
				segment: "",
				country: "",
				risk: "",
				blockReason: "",
				currency: "",
				minUtilization: 0
			});
			this._applyFilters();
		},

		onShowAccounts: function() {
			this.byId("mainTabs").setSelectedKey("accounts");
		},

		onShowExceptions: function() {
			this.byId("mainTabs").setSelectedKey("exceptions");
		},

		onOpenDetail: function(oEvent) {
			var oContext = oEvent.getSource().getBindingContext("ui");
			var oAccount = oContext && oContext.getObject();
			if (!oAccount) {
				return;
			}
			this._oUiModel.setProperty("/selectedAccount", oAccount);
			this.byId("app").to(this.byId("detailPage"));
		},

		onBackToDashboard: function() {
			this.byId("app").backToPage(this.byId("dashboardPage").getId());
		},

		onBusinessAction: function(oEvent) {
			var sAction = oEvent.getSource().getText();
			MessageToast.show(sAction + " requires a custom backend action.");
		},

		onExportCsv: function() {
			var aRows = this._oUiModel.getProperty("/filteredAccounts") || [];
			var aColumns = [
				"BusinessPartner",
				"BusinessPartnerFullName",
				"CreditSegment",
				"CreditLimitAmount",
				"DynamicCreditExposureAmount",
				"DynamicCreditExposurePercent",
				"CreditRiskClass",
				"CreditAccountIsBlocked",
				"TotalOutstandingAmtInSndrCrcy"
			];
			var sCsv = aColumns.join(",") + "\n" + aRows.map(function(oRow) {
				return aColumns.map(function(sColumn) {
					return '"' + String(oRow[sColumn] === undefined ? "" : oRow[sColumn]).replace(/"/g, '""') + '"';
				}).join(",");
			}).join("\n");
			var oBlob = new Blob([sCsv], { type: "text/csv;charset=utf-8" });
			var sUrl = URL.createObjectURL(oBlob);
			var oLink = document.createElement("a");
			oLink.href = sUrl;
			oLink.download = "credit-account-monitor.csv";
			document.body.appendChild(oLink);
			oLink.click();
			document.body.removeChild(oLink);
			URL.revokeObjectURL(sUrl);
		},

		_loadAccounts: function() {
			var oModel = this.getOwnerComponent().getModel();
			var that = this;

			if (!oModel) {
				this._loadLocalMockAccounts();
				return;
			}

			oModel.read("/CreditAccountSummary", {
				success: function(oData) {
					that._setAccounts((oData && oData.results) || []);
				},
				error: function() {
					that._loadLocalMockAccounts();
				}
			});
		},

		_loadBusinessPartnerValueHelp: function() {
			var that = this;
			jQuery.ajax({
				url: "localService/mockdata/I_CrdtMBusinessPartnerVH.json",
				dataType: "json",
				success: function(aItems) {
					var aOptions = [{ key: "", text: "All Business Partners" }];
					(aItems || []).forEach(function(oItem) {
						if (oItem.BusinessPartner) {
							aOptions.push({
								key: oItem.BusinessPartner,
								text: oItem.BusinessPartner + " - " + (oItem.BusinessPartnerName || oItem.SearchTerm1 || "Unnamed")
							});
						}
					});
					that._oUiModel.setProperty("/businessPartnerOptions", aOptions);
				}
			});
		},

		_loadLocalMockAccounts: function() {
			var that = this;
			jQuery.ajax({
				url: "localService/mockdata/CreditAccountSummary.json",
				dataType: "json",
				success: function(aAccounts) {
					that._setAccounts(aAccounts || []);
					MessageToast.show("Using local preview data.");
				},
				error: function() {
					MessageToast.show("Credit account service is not available.");
				}
			});
		},

		_setAccounts: function(aAccounts) {
			this._oUiModel.setProperty("/accounts", aAccounts);
			this._buildFilterOptions(aAccounts);
			this._applyFilters();
		},

		_buildFilterOptions: function(aAccounts) {
			this._oUiModel.setProperty("/segmentOptions", this._buildOptions(aAccounts, "CreditSegment", "CreditSegmentName", "All Credit Segments"));
			this._oUiModel.setProperty("/countryOptions", this._buildOptions(aAccounts, "BusinessPartnerCountry", "BusinessPartnerCountry", "All Countries"));
			this._oUiModel.setProperty("/riskOptions", this._buildOptions(aAccounts, "CreditRiskClass", "CreditRiskClassName", "All Risk Classes"));
			this._oUiModel.setProperty("/blockReasonOptions", this._buildOptions(aAccounts, "CreditAccountBlockReason", "CrdtAcctBlockReasonDescription", "All Block Reasons"));
			this._oUiModel.setProperty("/currencyOptions", this._buildOptions(aAccounts, "CreditSegmentCurrency", "CreditSegmentCurrency", "All Currencies"));
		},

		_buildOptions: function(aAccounts, sKeyProperty, sTextProperty, sAllText) {
			var mSeen = {};
			var aOptions = [{ key: "", text: sAllText }];
			aAccounts.forEach(function(oAccount) {
				var sKey = oAccount[sKeyProperty];
				var sText = oAccount[sTextProperty] || sKey;
				if (sKey && !mSeen[sKey]) {
					mSeen[sKey] = true;
					aOptions.push({ key: sKey, text: sText });
				}
			});
			return aOptions;
		},

		_applyFilters: function() {
			var oFilters = this._oUiModel.getProperty("/filters");
			var aAccounts = this._oUiModel.getProperty("/accounts") || [];
			var sSearch = (oFilters.search || "").toLowerCase();

			var aFiltered = aAccounts.filter(function(oAccount) {
				var bMatchesSearch = !sSearch || [
					oAccount.BusinessPartner,
					oAccount.BusinessPartnerFullName,
					oAccount.BusinessPartnerCityName,
					oAccount.CreditAnalyst,
					oAccount.CreditCoordinatorName
				].join(" ").toLowerCase().indexOf(sSearch) !== -1;

				return bMatchesSearch &&
					(!oFilters.businessPartner || oAccount.BusinessPartner === oFilters.businessPartner) &&
					(!oFilters.segment || oAccount.CreditSegment === oFilters.segment) &&
					(!oFilters.country || oAccount.BusinessPartnerCountry === oFilters.country) &&
					(!oFilters.risk || oAccount.CreditRiskClass === oFilters.risk) &&
					(!oFilters.blockReason || oAccount.CreditAccountBlockReason === oFilters.blockReason) &&
					(!oFilters.currency || oAccount.CreditSegmentCurrency === oFilters.currency) &&
					(!oFilters.minUtilization || this._toNumber(oAccount.DynamicCreditExposurePercent) > oFilters.minUtilization);
			}.bind(this));

			this._oUiModel.setProperty("/filteredAccounts", aFiltered);
			this._refreshInsights(aFiltered);
		},

		_refreshInsights: function(aAccounts) {
			var iBlocked = 0;
			var iAbove80 = 0;
			var iOverdueHighRisk = 0;
			var fOutstanding = 0;
			var aExceptions = [];
			var mRisk = {};
			var mUtilization = {
				low: { label: "Below 50%", count: 0, state: "Success" },
				medium: { label: "50% to 80%", count: 0, state: "Warning" },
				high: { label: "Above 80%", count: 0, state: "Error" }
			};
			var mSegmentExposure = {};

			aAccounts.forEach(function(oAccount) {
				var fUtilization = this._toNumber(oAccount.DynamicCreditExposurePercent);
				var iArrears = this._toNumber(oAccount.OldestOpnItemNrOfDaysInArrears);
				var fExposure = this._toNumber(oAccount.DynamicCreditExposureAmount);
				var sRisk = oAccount.CreditRiskClass || "Unassigned";
				var sSegment = oAccount.CreditSegmentName || oAccount.CreditSegment || "Unassigned";

				if (oAccount.CreditAccountIsBlocked) {
					iBlocked++;
				}
				if (fUtilization > 80) {
					iAbove80++;
				}
				if (iArrears > 30 && this._isHighRisk(oAccount.CreditRiskClass)) {
					iOverdueHighRisk++;
				}
				fOutstanding += this._toNumber(oAccount.TotalOutstandingAmtInSndrCrcy);
				mRisk[sRisk] = (mRisk[sRisk] || 0) + 1;
				mSegmentExposure[sSegment] = (mSegmentExposure[sSegment] || 0) + fExposure;

				if (fUtilization < 50) {
					mUtilization.low.count++;
				} else if (fUtilization <= 80) {
					mUtilization.medium.count++;
				} else {
					mUtilization.high.count++;
				}

				var sException = this._getExceptionReason(oAccount);
				if (sException) {
					oAccount.exceptionReason = sException;
					aExceptions.push(oAccount);
				}
			}.bind(this));

			this._oUiModel.setProperty("/kpis", {
				totalAccounts: aAccounts.length,
				blockedAccounts: iBlocked,
				above80Utilization: iAbove80,
				overdueHighRisk: iOverdueHighRisk,
				totalOutstanding: this._formatCompactAmount(fOutstanding)
			});
			this._oUiModel.setProperty("/exceptions", aExceptions);
			this._oUiModel.setProperty("/exceptionsCount", aExceptions.length);
			this._oUiModel.setProperty("/topOverdue", aAccounts.slice().sort(function(a, b) {
				return this._toNumber(b.OldestOpnItemNrOfDaysInArrears) - this._toNumber(a.OldestOpnItemNrOfDaysInArrears);
			}.bind(this)).slice(0, 5));
			this._oUiModel.setProperty("/riskDistribution", this._mapRiskDistribution(mRisk, aAccounts.length));
			this._oUiModel.setProperty("/utilizationDistribution", this._mapNamedDistribution(mUtilization, aAccounts.length));
			this._oUiModel.setProperty("/segmentExposure", this._mapSegmentExposure(mSegmentExposure));
		},

		_getExceptionReason: function(oAccount) {
			if (oAccount.CreditAccountIsBlocked) {
				return "Blocked account";
			}
			if (this._toNumber(oAccount.DynamicCreditExposurePercent) > 90) {
				return "Utilization above 90%";
			}
			if (this._toNumber(oAccount.OldestOpnItemNrOfDaysInArrears) > 30) {
				return "Overdue more than 30 days";
			}
			if (oAccount.BusinessPartnerIsCritical) {
				return "Critical customer";
			}
			return "";
		},

		_mapRiskDistribution: function(mDistribution, iTotal) {
			return Object.keys(mDistribution).sort().map(function(sKey) {
				return {
					label: "Risk " + sKey,
					count: mDistribution[sKey],
					share: iTotal ? Math.round((mDistribution[sKey] / iTotal) * 100) : 0,
					state: this.formatRiskState(sKey)
				};
			}.bind(this));
		},

		_mapNamedDistribution: function(mDistribution, iTotal) {
			return Object.keys(mDistribution).map(function(sKey) {
				var oItem = mDistribution[sKey];
				return {
					label: oItem.label,
					count: oItem.count,
					state: oItem.state,
					share: iTotal ? Math.round((oItem.count / iTotal) * 100) : 0
				};
			});
		},

		_mapSegmentExposure: function(mSegmentExposure) {
			var fTotal = Object.keys(mSegmentExposure).reduce(function(fSum, sKey) {
				return fSum + mSegmentExposure[sKey];
			}, 0);
			return Object.keys(mSegmentExposure).sort().map(function(sKey) {
				return {
					label: sKey,
					amountText: this._formatCompactAmount(mSegmentExposure[sKey]),
					share: fTotal ? Math.round((mSegmentExposure[sKey] / fTotal) * 100) : 0
				};
			}.bind(this));
		},

		_isHighRisk: function(sRiskClass) {
			return sRiskClass === "C" || sRiskClass === "D" || sRiskClass === "3" || sRiskClass === "4";
		},

		_toNumber: function(vValue) {
			var fValue = parseFloat(vValue);
			return isNaN(fValue) ? 0 : fValue;
		},

		_formatCompactAmount: function(fValue) {
			if (fValue >= 10000000) {
				return (fValue / 10000000).toFixed(1) + " Cr";
			}
			if (fValue >= 100000) {
				return (fValue / 100000).toFixed(1) + " L";
			}
			return Math.round(fValue).toString();
		},

		formatAmount: function(vValue) {
			return this._toNumber(vValue).toLocaleString(undefined, { maximumFractionDigits: 2 });
		},

		formatAmountWithUnit: function(vValue, sUnit) {
			return this.formatAmount(vValue) + (sUnit ? " " + sUnit : "");
		},

		formatPercentValue: function(vValue) {
			return Math.min(Math.max(this._toNumber(vValue), 0), 100);
		},

		formatPercentText: function(vValue) {
			return this._toNumber(vValue).toFixed(1) + "%";
		},

		formatDate: function(vValue) {
			if (!vValue) {
				return "";
			}
			var oDate = vValue instanceof Date ? vValue : new Date(vValue);
			return isNaN(oDate.getTime()) ? String(vValue) : oDate.toLocaleDateString();
		},

		formatRiskState: function(sRiskClass) {
			if (sRiskClass === "A" || sRiskClass === "1") {
				return "Success";
			}
			if (sRiskClass === "B" || sRiskClass === "2" || sRiskClass === "C" || sRiskClass === "3") {
				return "Warning";
			}
			if (sRiskClass === "D" || sRiskClass === "4") {
				return "Error";
			}
			return "None";
		},

		formatUtilizationState: function(vValue) {
			var fValue = this._toNumber(vValue);
			if (fValue > 90) {
				return "Error";
			}
			if (fValue > 75) {
				return "Warning";
			}
			return "Success";
		},

		formatBlockedText: function(bIsBlocked) {
			return bIsBlocked ? "BLOCKED" : "Open";
		},

		formatBlockedState: function(bIsBlocked) {
			return bIsBlocked ? "Error" : "Success";
		},

		formatArrearsText: function(vValue) {
			return "Days in arrears: " + this._toNumber(vValue);
		},

		formatOutstandingText: function(vValue) {
			return "Outstanding: " + this._formatCompactAmount(this._toNumber(vValue));
		}
	});
});