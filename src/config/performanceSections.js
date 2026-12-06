/** Existing sheet identities; shared by sidebar links and URL selection. */
export const performanceSections = {
  "financial-performance": {
    "route": "/FinancialPerformance",
    "sections": [
      {
        "id": "profit-costs",
        "label": "Profit and Loss"
      },
      {
        "id": "cash-liquidity",
        "label": "Cash & Liquidity"
      },
      {
        "id": "financial-strength",
        "label": "Financial Strength"
      },
      {
        "id": "balance-sheet",
        "label": "Balance Sheet"
      },
      {
        "id": "loans",
        "label": "Loan Repayments"
      },
      {
        "id": "equity-structure",
        "label": "Equity Structure"
      }
    ]
  },
  "people-performance": {
    "route": "/People",
    "sections": [
      {
        "id": "summary",
        "label": "Overview"
      },
      {
        "id": "capability",
        "label": "Capability"
      },
      {
        "id": "capacity",
        "label": "Capacity"
      },
      {
        "id": "stability",
        "label": "Stability & Continuity"
      }
    ]
  },
  "commercial-performance": {
    "route": "/MarketingSales",
    "sections": [
      {
        "id": "summary",
        "label": "Overview"
      },
      {
        "id": "revenue-concentration",
        "label": "Revenue Concentration"
      },
      {
        "id": "demand-sustainability",
        "label": "Demand Sustainability"
      },
      {
        "id": "pipeline-visibility",
        "label": "Pipeline Visibility"
      }
    ]
  },
  "esg-performance": {
    "route": "/SocialImpact",
    "sections": [
      {
        "id": "environmental",
        "label": "Environmental"
      },
      {
        "id": "social",
        "label": "Social"
      },
      {
        "id": "governance",
        "label": "Governance"
      }
    ]
  }
}

export function performanceSectionRoute(groupId,sectionId){
 const group=performanceSections[groupId];
 if(!group||!group.sections.some(section=>section.id===sectionId))throw new Error('Unknown performance section');
 return group.route+'?section='+encodeURIComponent(sectionId);
}
export function selectedPerformanceSection(groupId,search=''){
 const group=performanceSections[groupId];if(!group)throw new Error('Unknown performance group');
 const requested=new URLSearchParams(search).get('section');return group.sections.find(section=>section.id===requested)?.id||group.sections[0].id;
}
