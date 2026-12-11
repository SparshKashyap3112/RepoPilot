from agents.approval.approval_manager import ApprovalManager
from agents.approval.safe_patch_executor import SafePatchExecutor


class ApprovalWorkflow:
    """
    Coordinates human approval decisions and safe patch execution.

    Approval and execution are deliberately separate operations.
    """

    def __init__(
        self,
        repository_path,
        approval_manager=None,
        safe_patch_executor=None
    ):

        self.approval_manager = (
            approval_manager or ApprovalManager()
        )

        self.safe_patch_executor = (
            safe_patch_executor or SafePatchExecutor(
                repository_path=repository_path,
                approval_manager=self.approval_manager
            )
        )

    def approve_request(self, approval_id):

        # Confirm that the approval request exists.
        approval = self.approval_manager.get_approval(
            approval_id
        )

        if approval["status"] != "pending":

            raise ValueError(
                "Only pending requests can be approved."
            )

        result = self.approval_manager.approve(
            approval_id
        )

        return {
            "success": True,
            "status": "approved",
            "approval_id": approval_id,
            "message": "Proposal approved successfully.",
            "approval": result
        }

    def reject_request(
        self,
        approval_id,
        reason="Rejected by user"
    ):

        approval = self.approval_manager.get_approval(
            approval_id
        )

        if approval["status"] != "pending":

            raise ValueError(
                "Only pending requests can be rejected."
            )

        result = self.approval_manager.reject(
            approval_id,
            reason
        )

        return {
            "success": True,
            "status": "rejected",
            "approval_id": approval_id,
            "message": "Proposal rejected successfully.",
            "approval": result
        }

    def execute_approved(self, approval_id):

        # SafePatchExecutor independently verifies approval.
        # This method never bypasses its approval check.
        result = self.safe_patch_executor.execute_approved(
            approval_id
        )

        return result
