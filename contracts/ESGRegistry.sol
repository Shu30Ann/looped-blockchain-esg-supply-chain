// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ESGRegistry {
    address public immutable owner;
    mapping(address => bool) private approvedSuppliers;
    mapping(bytes32 => ReportAnchor) private anchoredReports;

    struct ReportAnchor {
        address supplier;
        uint256 submittedAt;
        bool exists;
    }

    event SupplierApproved(address indexed supplier, address indexed approvedBy, uint256 approvedAt);
    event SupplierRevoked(address indexed supplier, address indexed revokedBy, uint256 revokedAt);
    event ReportAnchored(bytes32 indexed reportHash, address indexed supplier, uint256 anchoredAt);

    error OnlyOwner();
    error OnlyApprovedSupplier();
    error InvalidSupplier();
    error InvalidReportHash();
    error SupplierAlreadyApproved(address supplier);
    error SupplierNotApproved(address supplier);
    error ReportAlreadyAnchored(bytes32 reportHash);

    constructor(address initialOwner) {
        address resolvedOwner = initialOwner == address(0) ? msg.sender : initialOwner;
        owner = resolvedOwner;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    modifier onlyApprovedSupplier() {
        if (!approvedSuppliers[msg.sender]) revert OnlyApprovedSupplier();
        _;
    }

    function approveSupplier(address supplier) external onlyOwner {
        if (supplier == address(0)) revert InvalidSupplier();
        if (approvedSuppliers[supplier]) revert SupplierAlreadyApproved(supplier);

        approvedSuppliers[supplier] = true;
        emit SupplierApproved(supplier, msg.sender, block.timestamp);
    }

    function revokeSupplier(address supplier) external onlyOwner {
        if (supplier == address(0)) revert InvalidSupplier();
        if (!approvedSuppliers[supplier]) revert SupplierNotApproved(supplier);

        approvedSuppliers[supplier] = false;
        emit SupplierRevoked(supplier, msg.sender, block.timestamp);
    }

    function isApprovedSupplier(address supplier) external view returns (bool) {
        return approvedSuppliers[supplier];
    }

    function submitReportHash(bytes32 reportHash) external onlyApprovedSupplier {
        _anchorReport(reportHash);
    }

    function isReportHashAnchored(bytes32 reportHash) external view returns (bool) {
        return anchoredReports[reportHash].exists;
    }

    function getReportAnchor(bytes32 reportHash) external view returns (address supplier, uint256 submittedAt, bool exists) {
        ReportAnchor memory anchor = anchoredReports[reportHash];
        return (anchor.supplier, anchor.submittedAt, anchor.exists);
    }

    function _anchorReport(bytes32 reportHash) internal {
        if (reportHash == bytes32(0)) revert InvalidReportHash();
        if (anchoredReports[reportHash].exists) revert ReportAlreadyAnchored(reportHash);

        anchoredReports[reportHash] = ReportAnchor({
            supplier: msg.sender,
            submittedAt: block.timestamp,
            exists: true
        });

        emit ReportAnchored(reportHash, msg.sender, block.timestamp);
    }
}
