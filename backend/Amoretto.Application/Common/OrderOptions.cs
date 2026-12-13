namespace Amoretto.Application.Common;

public class OrderOptions
{
    public decimal DeliveryFee { get; set; } = 30000;

    public int CakeMessageNoticeHours { get; set; } = 48;

    /// <summary>How many days ahead a custom cake must be requested (the footer promises 2 days).</summary>
    public int CustomCakeNoticeDays { get; set; } = 2;

    public string TimeZone { get; set; } = "Asia/Ho_Chi_Minh";
}
