import sql from "../configs/db.js";


export const getUserCreations = async (req, res)=>{
    try {
        const {userId} = req.auth()

       const creations = await sql`SELECT * FROM creations WHERE user_id = ${userId} ORDER BY created_at DESC`;

        res.json({ success: true, creations });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}

export const getPublishedCreations = async (req, res)=>{
    try {

       const creations = await sql`
       SELECT * FROM creations WHERE publish = true ORDER BY created_at DESC`;

        res.json({ success: true, creations });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}

export const toggleLikeCreation = async (req, res)=>{
    try {
        const {userId} = req.auth()
        const {id} = req.body

        if(!id){
            return res.json({ success: false, message: "Creation ID is required" })
        }

        const [creation] = await sql`SELECT * FROM creations WHERE id = ${id}`

        if(!creation){
            return res.json({ success: false, message: "Creation not found" })
        }

        const currentLikes = Array.isArray(creation.likes) ? creation.likes : [];
        const userIdStr = userId.toString();
        let updatedLikes;
        let message;

        if(currentLikes.includes(userIdStr)){
            updatedLikes = currentLikes.filter((user)=>user !== userIdStr);
            message = 'Creation Unliked'
        }else{
            updatedLikes = [...currentLikes, userIdStr]
            message = 'Creation Liked'
        }

        await sql`UPDATE creations SET likes = ${updatedLikes}::text[] WHERE id = ${id}`;

        res.json({ success: true, message });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}

export const togglePublishCreation = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.body;

        if (!id) {
            return res.json({ success: false, message: "Creation ID is required" });
        }

        const [creation] = await sql`SELECT * FROM creations WHERE id = ${id} AND user_id = ${userId}`;

        if (!creation) {
            return res.json({ success: false, message: "Creation not found or not authorized" });
        }

        const newPublishStatus = !creation.publish;

        await sql`UPDATE creations SET publish = ${newPublishStatus} WHERE id = ${id} AND user_id = ${userId}`;

        res.json({
            success: true,
            publish: newPublishStatus,
            message: newPublishStatus
                ? "Visual published to Community Showcase! Other creators can now view and like it."
                : "Visual unpublished from Community Showcase."
        });
    } catch (error) {
        console.error("Toggle publish creation error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const deleteUserCreation = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.params;

    // Check if creation exists and belongs to the current user
    const [creation] = await sql`
      SELECT * FROM creations WHERE id = ${id} AND user_id = ${userId}
    `;

    if (!creation) {
      return res.json({
        success: false,
        message: "Creation not found or not authorized"
      });
    }

    // Delete the creation
    await sql`DELETE FROM creations WHERE id = ${id} AND user_id = ${userId}`;

    res.json({ success: true, message: "Creation deleted successfully" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

export const upgradeUserPlan = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { plan = 'premium' } = req.body;

    const { clerkClient } = await import('@clerk/express');
    await clerkClient.users.updateUserMetadata(userId, {
      publicMetadata: { plan },
      privateMetadata: { plan }
    });

    res.json({
      success: true,
      message: plan === 'premium' ? "Successfully upgraded to Premium Plan!" : "Plan updated to Free",
      plan
    });
  } catch (error) {
    console.error("Upgrade plan error:", error);
    res.json({ success: false, message: error.message || "Failed to update plan" });
  }
};
